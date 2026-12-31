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

/** The live sources that are a grid of numbers over the world. */

import type { DynamicSourceId } from "./dynamicSnapshotTypes";

export type DynamicScalarGridSourceCatalogEntry = Readonly<{
  sourceId: DynamicSourceId;
  label: string;
  kind: "scalarGrid";
  attribution: string;
  licenseNote: string;
  defaultRefreshIntervalMs: number;
  spatialNote: string;
  timePolicy: "wallClockCurrent";
}>;

export const AURORA_FORECAST_SOURCE_ID: DynamicSourceId = "noaa-aurora-forecast-v1";

/** The feed is renewed about every five minutes, for the hour ahead. */
export const AURORA_FORECAST_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

const ENTRIES: readonly DynamicScalarGridSourceCatalogEntry[] = [
  {
    sourceId: AURORA_FORECAST_SOURCE_ID,
    label: "Aurora",
    kind: "scalarGrid",
    attribution: "NOAA Space Weather Prediction Center, OVATION aurora forecast",
    licenseNote: "U.S. Government work, public domain.",
    defaultRefreshIntervalMs: AURORA_FORECAST_REFRESH_INTERVAL_MS,
    spatialNote: "The chance of aurora in percent, at every whole degree.",
    timePolicy: "wallClockCurrent",
  },
];

export function getDynamicScalarGridSourceCatalogEntry(
  sourceId: DynamicSourceId,
): DynamicScalarGridSourceCatalogEntry | null {
  return ENTRIES.find((entry) => entry.sourceId === sourceId) ?? null;
}
