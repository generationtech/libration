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
import { describe, expect, it } from "vitest";
import { LAND_RISK_KINDS, LAND_RISK_STEPS } from "../core/landRisk";
import { encodeRgbaPng } from "./cloudsPng";
import { colorMapArchiveSource } from "./colorMapArchive";
import {
  DROUGHT_TIMES_URL,
  createLandRiskMapLoader,
  landRiskMapUrl,
  newestDroughtMs,
  paintLandRiskMap,
} from "./landRiskArchiveImages";
import { COPERNICUS_COLORS, paintLandRisk } from "./landRiskImage";
import type { PaintMapRequest, PaintedMap } from "./worldPicture";
import type { LandRiskKind } from "../core/landRisk";

const DAY = 24 * 3_600_000;
const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 0, 2, 9);
const TODAY = Date.UTC(2027, 0, 2);
const { signal } = new AbortController();

const capabilities = (until: string): string =>
  `<Layer><Name>other</Name><Extent name="time">2001-01-01/2026-12-31/P1D</Extent></Layer>` +
  `<Layer><Name>rdria</Name><Dimension name="time" units="ISO8601"/>` +
  `<Extent name="time" nearestValue="0">2010-01-01/${until}/P10D</Extent></Layer>`;

function setup(
  hasMap: (request: PaintMapRequest<LandRiskKind>) => boolean = () => true,
  newest = "2026-12-01",
) {
  const painted: PaintMapRequest<LandRiskKind>[] = [];
  const urls: string[] = [];
  const load = createLandRiskMapLoader(
    async (request): Promise<PaintedMap | null> => {
      painted.push(request);
      return hasMap(request)
        ? {
            png: new Uint8Array([1]),
            grid: { kind: request.kind, width: 1, height: 1, steps: Uint8Array.of(1) },
          }
        : null;
    },
    async (url) => {
      urls.push(url);
      return new Response(capabilities(newest), { headers: { "content-type": "text/xml" } });
    },
  );
  const dayOf = async (kind: LandRiskKind, atMs: number, wallMs = NOW) => {
    const map = await load({ kind, atMs, wallMs, detailed: false }, signal);
    return map === null ? null : new Date(map.dayMs).toISOString().slice(0, 10);
  };
  return { dayOf, painted, urls };
}

describe("the map of fire danger", () => {
  it("is that of the day, past, present, and to come", async () => {
    const { dayOf, urls } = setup();
    expect(await dayOf("fireDanger", Date.UTC(2024, 6, 25, 12))).toBe("2024-07-25");
    expect(await dayOf("fireDanger", NOW)).toBe("2027-01-02");
    expect(await dayOf("fireDanger", NOW + 5 * DAY)).toBe("2027-01-07");
    expect(urls).toEqual([]);
  });

  it("is painted again every few hours while it is a forecast, and once after that", async () => {
    const { dayOf, painted } = setup();
    for (const hour of [0, 1, 5, 6, 7]) await dayOf("fireDanger", NOW, NOW + hour * HOUR);
    expect(painted).toHaveLength(2);
    const past = setup();
    for (const hour of [0, 50]) await past.dayOf("fireDanger", TODAY - 3 * DAY, NOW + hour * HOUR);
    expect(past.painted).toHaveLength(1);
  });

  it("is the one before for a missing day, but none from before the record", async () => {
    const gap = setup(({ dayMs }) => dayMs < TODAY);
    expect(await gap.dayOf("fireDanger", NOW)).toBe("2027-01-01");
    const first = setup(() => false);
    expect(await first.dayOf("fireDanger", Date.UTC(2024, 0, 2))).toBeNull();
    expect(first.painted).toHaveLength(2);
  });

  it("is wanted up to eight days ahead, and not before 2024, where the service gives a wrong one", () => {
    const planAt = (utcMs: number) => colorMapArchiveSource("fireDanger").plan({ utcMs, speed: 1 }, NOW);
    expect(planAt(NOW + 7 * DAY)).toHaveProperty("slots");
    expect(planAt(NOW + 9 * DAY)).toEqual({ none: "future" });
    expect(planAt(Date.UTC(2023, 11, 31))).toEqual({ none: "before" });
  });

  it("is that of the day to come, not of today, when time is set ahead", async () => {
    const asked: number[] = [];
    const source = colorMapArchiveSource("fireDanger", {
      nowMs: () => NOW,
      loadMap: async ({ atMs }) => (asked.push(atMs), null),
    });
    const plan = source.plan({ utcMs: NOW + 5 * DAY, speed: 1 }, NOW);
    if ("none" in plan) throw new Error(plan.none);
    await source.load(plan.slots[0]!, signal);
    expect(new Date(asked[0]!).toISOString().slice(0, 10)).toBe("2027-01-07");
  });
});

describe("the map of drought", () => {
  it("is the newest there is for the present, and the list is not asked for each time", async () => {
    const { dayOf, painted, urls } = setup();
    for (const hour of [0, 1, 2]) {
      expect(await dayOf("drought", NOW, NOW + hour * HOUR)).toBe("2026-12-01");
    }
    expect(urls).toEqual([DROUGHT_TIMES_URL]);
    expect(painted).toHaveLength(1);
    await dayOf("drought", NOW, NOW + 7 * HOUR);
    expect(urls).toHaveLength(2);
  });

  it("is that of the ten days for the past, without asking for the newest", async () => {
    const { dayOf, urls } = setup();
    expect(await dayOf("drought", Date.UTC(2022, 7, 19))).toBe("2022-08-11");
    expect(urls).toEqual([]);
  });

  it("is none for the present when the newest is months old", async () => {
    expect(await setup(undefined, "2026-09-01").dayOf("drought", NOW)).toBeNull();
  });

  it("finds the newest day in what the service lists, and none in anything else", () => {
    expect(newestDroughtMs(capabilities("2026-12-11"))).toBe(Date.UTC(2026, 11, 11));
    expect(newestDroughtMs("<html></html>")).toBeNull();
  });

  it("is wanted in one size, and not for days to come", () => {
    const source = colorMapArchiveSource("drought");
    const plan = source.plan({ utcMs: NOW, speed: 1 }, NOW);
    expect("slots" in plan && plan.slots.map(({ isDetailed }) => isDetailed)).toEqual([undefined]);
    expect(source.plan({ utcMs: NOW + DAY, speed: 1 }, NOW)).toEqual({ none: "future" });
  });
});

describe("one map from Copernicus", () => {
  it("is asked for by day, fire danger at two sizes", () => {
    const paramsOf = (kind: LandRiskKind, detailed: boolean) =>
      new URL(landRiskMapUrl({ kind, dayMs: TODAY, detailed })).searchParams;
    expect(paramsOf("fireDanger", false).get("TIME")).toBe("2027-01-02");
    expect(paramsOf("fireDanger", false).get("WIDTH")).toBe("1440");
    expect(paramsOf("fireDanger", true).get("WIDTH")).toBe("2880");
    expect(paramsOf("drought", false).get("LAYERS")).toBe("rdria");
  });

  it("has a class for each of its colors", () => {
    for (const kind of LAND_RISK_KINDS) {
      expect(COPERNICUS_COLORS[kind]).toHaveLength(LAND_RISK_STEPS[kind].length);
      const rgba = Uint8Array.from(
        COPERNICUS_COLORS[kind].flatMap((color) => [color >> 16, (color >> 8) & 255, color & 255, 255]),
      );
      const grid = paintLandRisk(kind, { width: rgba.length / 4, height: 1, rgba });
      expect([...grid.steps]).toEqual(LAND_RISK_STEPS[kind].map((_, step) => step + 1));
      const last = LAND_RISK_STEPS[kind][LAND_RISK_STEPS[kind].length - 1]!.color;
      expect([...rgba.subarray(-4)]).toEqual([last[0], last[1], last[2], 255]);
    }
  });

  it("is none when it comes empty, as beyond the forecast", async () => {
    const png = encodeRgbaPng(1, 1, new Uint8Array(4)) as Uint8Array<ArrayBuffer>;
    const answer = await paintLandRiskMap(
      { kind: "fireDanger", dayMs: TODAY + 9 * DAY, detailed: false },
      signal,
      async () => new Response(png, { headers: { "content-type": "image/png" } }),
    );
    expect(answer).toBeNull();
  });
});
