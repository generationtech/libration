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

/** Fetches the aurora forecast of NOAA's Space Weather Prediction Center, and checks it. */

import {
  WORLD_GRID_COLUMNS,
  WORLD_GRID_ROWS,
  worldGridIndex,
  type WorldGrid,
} from "../core/worldGrid";
import type {
  DynamicAcquisitionResult,
  DynamicSnapshotAcquisitionAdapter,
} from "./dynamicAcquisitionTypes";
import {
  AURORA_FORECAST_SOURCE_ID,
  getDynamicScalarGridSourceCatalogEntry,
} from "./dynamicScalarGridSourceCatalog";
import { buildDynamicSnapshotRecord } from "./dynamicSnapshotContracts";
import { createLiveHttpAcquisitionAdapter } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn, LiveHttpFetchOk } from "./liveHttpAcquisitionTypes";

export const AURORA_FORECAST_URL = "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json";

const TIMEOUT_MS = 15_000;
const CELLS = WORLD_GRID_COLUMNS * WORLD_GRID_ROWS;

/** The model does not reach this far from the poles. What the feed has there is noise. */
const LOWEST_LATITUDE_DEG = 30;

export type AuroraForecast = {
  readonly grid: WorldGrid;
  /** The time it is made for, a little ahead of when it was issued. */
  readonly forecastTimeMs: number;
};

export function parseAuroraForecast(bytes: Uint8Array): AuroraForecast | { readonly error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { error: "invalid aurora json" };
  }
  const feed = (raw ?? {}) as { "Forecast Time"?: unknown; coordinates?: unknown };
  const forecastTimeMs = Date.parse(String(feed["Forecast Time"]));
  if (!Number.isFinite(forecastTimeMs)) {
    return { error: "aurora forecast has no time" };
  }
  if (!Array.isArray(feed.coordinates)) {
    return { error: "aurora forecast has no grid" };
  }
  const values = new Uint8Array(CELLS);
  const isRead = new Uint8Array(CELLS);
  for (const cell of feed.coordinates as unknown[]) {
    if (!Array.isArray(cell)) continue;
    const [lonDeg, latDeg, chance] = cell as unknown[];
    if (!Number.isInteger(lonDeg) || !Number.isInteger(latDeg) || !Number.isFinite(chance)) continue;
    if (Math.abs(latDeg as number) > 90) continue;
    const index = worldGridIndex(lonDeg as number, latDeg as number);
    isRead[index] = 1;
    if (Math.abs(latDeg as number) >= LOWEST_LATITUDE_DEG) {
      values[index] = Math.min(100, Math.max(0, Math.round(chance as number)));
    }
  }
  if (isRead.includes(0)) {
    return { error: "aurora forecast has gaps" };
  }
  mendPole(values, 1);
  mendPole(values, -1);
  return { grid: { values }, forecastTimeMs };
}

/**
 * A pole is one place, but the feed gives it a value for every longitude, and it leaves the ring
 * beside the south pole empty. Both are filled from the ring two degrees away.
 */
function mendPole(values: Uint8Array, side: 1 | -1): void {
  const row = (latDeg: number): Uint8Array => {
    const start = worldGridIndex(-180, side * latDeg);
    return values.subarray(start, start + WORLD_GRID_COLUMNS);
  };
  const outer = row(88);
  const inner = row(89);
  const mean = outer.reduce((sum, value) => sum + value, 0) / WORLD_GRID_COLUMNS;
  row(90).fill(Math.round(mean));
  if (inner.every((value) => value === 0)) {
    outer.forEach((value, i) => {
      inner[i] = Math.round((value + mean) / 2);
    });
  }
}

export function auroraForecastEntryFromFetched(
  fetched: Pick<LiveHttpFetchOk, "bytes">,
  acquiredAtMs: number,
  origin: "live" | "fixture" = "live",
): DynamicAcquisitionResult {
  const forecast = parseAuroraForecast(fetched.bytes);
  if ("error" in forecast) {
    return { ok: false, error: forecast.error };
  }
  const { grid, forecastTimeMs } = forecast;
  const catalog = getDynamicScalarGridSourceCatalogEntry(AURORA_FORECAST_SOURCE_ID)!;
  const record = buildDynamicSnapshotRecord(
    {
      sourceId: AURORA_FORECAST_SOURCE_ID,
      kind: "scalarGrid",
      // A forecast fetched twice is still one forecast.
      versionId: `aurora-${forecastTimeMs}`,
      acquiredAtMs,
      validTimeMs: forecastTimeMs,
      origin,
      attribution: catalog.attribution,
      licenseNote: catalog.licenseNote,
    },
    { kind: "scalarGrid", grid },
  );
  return record ? { ok: true, entry: { record } } : { ok: false, error: "invalid snapshot record" };
}

export function createAuroraForecastAcquisitionAdapter({
  nowMs = Date.now,
  fetchFn,
}: { nowMs?: () => number; fetchFn?: LiveHttpFetchFn } = {}): DynamicSnapshotAcquisitionAdapter {
  const { attribution, licenseNote } = getDynamicScalarGridSourceCatalogEntry(
    AURORA_FORECAST_SOURCE_ID,
  )!;
  return createLiveHttpAcquisitionAdapter({
    sourceId: AURORA_FORECAST_SOURCE_ID,
    url: AURORA_FORECAST_URL,
    acceptContentTypes: ["application/json"],
    timeoutMs: TIMEOUT_MS,
    ...(fetchFn !== undefined ? { fetchFn } : {}),
    attribution: { attribution, licenseNote },
    toEntry: (fetched) => auroraForecastEntryFromFetched(fetched, nowMs()),
  });
}
