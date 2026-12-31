/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */

import { describe, expect, it, vi } from "vitest";
import { worldGridIndex } from "../core/worldGrid";
import { AURORA_FORECAST_URL, parseAuroraForecast } from "./auroraForecastAcquisition";
import { auroraStatusCopy, mayShowAurora, resolveAuroraStatus } from "./auroraStatus";
import { createDynamicDataLifecycleHost } from "./dynamicDataLifecycleHost";
import { AURORA_FORECAST_SOURCE_ID } from "./dynamicScalarGridSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";

const FORECAST_TIME = "2026-12-31T00:58:00Z";
const FORECAST_MS = Date.parse(FORECAST_TIME);
const MINUTE_MS = 60_000;

/** Laid out as the feed is: longitudes from 0 eastward, each from the south pole up. */
function feedBytes(
  chanceAt: (lonDeg: number, latDeg: number) => number,
  change: (feed: Record<string, unknown>) => void = () => {},
): Uint8Array {
  const coordinates: number[][] = [];
  for (let lon = 0; lon < 360; lon += 1) {
    for (let lat = -90; lat <= 90; lat += 1) {
      coordinates.push([lon, lat, chanceAt(lon, lat)]);
    }
  }
  const feed: Record<string, unknown> = { "Forecast Time": FORECAST_TIME, coordinates };
  change(feed);
  return new TextEncoder().encode(JSON.stringify(feed));
}

function parsed(bytes: Uint8Array) {
  const result = parseAuroraForecast(bytes);
  if ("error" in result) throw new Error(result.error);
  return result;
}

describe("parseAuroraForecast", () => {
  it("puts each number at its place, west of Greenwich too", () => {
    const { grid, forecastTimeMs } = parsed(
      feedBytes((lon, lat) => (lat === 66 ? (lon === 200 ? 40 : lon === 10 ? 20 : 0) : 0)),
    );
    expect(forecastTimeMs).toBe(FORECAST_MS);
    expect(grid.values[worldGridIndex(-160, 66)]).toBe(40);
    expect(grid.values[worldGridIndex(10, 66)]).toBe(20);
    expect(grid.values.reduce((sum, value) => sum + value, 0)).toBe(60);
  });

  it("leaves out the noise near the equator, and fills the empty ring by the south pole", () => {
    const { grid } = parsed(
      feedBytes((_, lat) => (lat === 0 ? 6 : lat <= -88 && lat !== -89 ? 4 : 0)),
    );
    expect(grid.values[worldGridIndex(30, 0)]).toBe(0);
    expect(grid.values[worldGridIndex(30, -89)]).toBe(4);
    expect(grid.values[worldGridIndex(30, -90)]).toBe(4);
  });

  it.each([
    ["is not JSON", new TextEncoder().encode("<html>")],
    ["has no time", feedBytes(() => 1, (feed) => delete feed["Forecast Time"])],
    ["has no numbers", feedBytes(() => 1, (feed) => delete feed.coordinates)],
    ["has gaps", feedBytes(() => 1, (feed) => (feed.coordinates as unknown[]).splice(500, 200))],
  ])("refuses an answer that %s", (_, bytes) => {
    expect(parseAuroraForecast(bytes)).toHaveProperty("error");
  });
});

describe("the aurora in the lifecycle host", () => {
  function hostWith(respond: () => Promise<Response>) {
    const fetchFn = vi.fn<LiveHttpFetchFn>(respond);
    const timers = new Set<number>();
    const host = createDynamicDataLifecycleHost({
      auroraLiveFetchFn: fetchFn,
      nowMs: () => FORECAST_MS - 50 * MINUTE_MS,
      setIntervalFn: () => {
        timers.add(timers.size + 1);
        return timers.size;
      },
      clearIntervalFn: (id) => void timers.delete(id as number),
    });
    return { host, fetchFn, timers };
  }

  function answer(bytes: Uint8Array): Response {
    return new Response(bytes.slice().buffer as ArrayBuffer, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  it("fetches when it is on, keeps one grid for every frame, and stops when it is off", async () => {
    const { host, fetchFn, timers } = hostWith(async () =>
      answer(feedBytes((_, lat) => (lat === 66 ? 30 : 0))),
    );
    const viewAt = (ms: number) =>
      host.attachForProductInstant(ms).getPreparedScalarGrid(AURORA_FORECAST_SOURCE_ID);
    expect(viewAt(FORECAST_MS)).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();

    host.ensureAuroraConsumer();
    await vi.waitFor(() => expect(viewAt(FORECAST_MS)).not.toBeNull());
    expect(String(fetchFn.mock.calls[0]![0])).toBe(AURORA_FORECAST_URL);
    const view = viewAt(FORECAST_MS)!;
    expect(view.origin).toBe("live");
    expect(view.validTimeMs).toBe(FORECAST_MS);
    expect(viewAt(FORECAST_MS + 1000)!.grid).toBe(view.grid);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    host.stopAuroraConsumer();
    expect(timers.size).toBe(0);
    host.dispose();
  });

  it("has nothing to show when the answer cannot be used", async () => {
    const { host, fetchFn } = hostWith(async () => answer(new TextEncoder().encode("{}")));
    host.ensureAuroraConsumer();
    await vi.waitFor(() => {
      const data = host.attachForProductInstant(FORECAST_MS);
      expect(data.getLifecycleState(AURORA_FORECAST_SOURCE_ID).state).toBe("error");
      expect(data.getPreparedScalarGrid(AURORA_FORECAST_SOURCE_ID)).toBeNull();
    });
    expect(fetchFn).toHaveBeenCalled();
    host.dispose();
  });
});

describe("aurora status", () => {
  const view = {
    sourceId: AURORA_FORECAST_SOURCE_ID,
    versionId: "v",
    grid: { values: new Uint8Array(0) },
    validTimeMs: FORECAST_MS,
    acquiredAtMs: FORECAST_MS,
    origin: "live" as const,
  };

  it("shows a forecast near its own time only", () => {
    expect(mayShowAurora(view, FORECAST_MS - 60 * MINUTE_MS)).toBe(true);
    expect(mayShowAurora(view, FORECAST_MS + 91 * MINUTE_MS)).toBe(false);
    expect(mayShowAurora(view, FORECAST_MS - 24 * 60 * MINUTE_MS)).toBe(false);
  });

  it("never passes a recorded forecast off as live", () => {
    const recorded = { ...view, origin: "fixture" as const };
    expect(mayShowAurora(recorded, FORECAST_MS)).toBe(false);
    const allowed = { ...recorded, devAllowFixturePaint: true };
    expect(resolveAuroraStatus(allowed, FORECAST_MS, "ready").hint).toBe("recorded");
  });

  it("says what is shown, and why nothing is", () => {
    const copy = (...args: Parameters<typeof resolveAuroraStatus>) =>
      auroraStatusCopy(resolveAuroraStatus(...args));
    expect(copy(view, FORECAST_MS, "ready")).toBe("Aurora forecast for 00:58 UTC.");
    // A fetch that fails later does not take away the forecast that is on the map.
    expect(copy(view, FORECAST_MS, "error")).toBe("Aurora forecast for 00:58 UTC.");
    expect(copy(null, FORECAST_MS, "loading")).toMatch(/Loading/);
    expect(copy(null, FORECAST_MS, "error")).toMatch(/cannot be reached/);
    expect(copy(view, FORECAST_MS + 180 * MINUTE_MS, "error")).toMatch(/cannot be reached/);
  });
});
