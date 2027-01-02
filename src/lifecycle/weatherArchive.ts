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

/**
 * The weather at the time shown: in the past, now, and some days ahead. All of it since March 2024 is
 * forecast, so the present is read from the same archive as any other time. Before that it is ERA5.
 */

import type { Isobar, PressureCenter } from "../core/airPressure";
import type { NumberField } from "../core/numberField";
import type { WindField, WindKind } from "../core/wind";
import { createArchiveWorkerClient } from "./archiveWorker";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { AIR_TEMPERATURE_SOURCE_ID } from "./dynamicEquirectSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";
import { PAST_WEATHER_FROM_MS } from "./pastWeatherFields";
import { FORECASTS_FROM_MS, WEATHER_AHEAD_MS } from "./weatherFields";
import { createWeatherMapLoader, type LoadWeatherMap } from "./weatherMaps";

export const AIR_PRESSURE_SOURCE_ID = "ecmwf-air-pressure-v1";
export const WIND_SOURCE_IDS = {
  wind: "ecmwf-wind-v1",
  jetStream: "ecmwf-jet-stream-v1",
} as const satisfies Record<WindKind, string>;

const HOUR_MS = 3_600_000;
/** How far apart the fields are that a forecast has. */
const STEP_MS = 3 * HOUR_MS;

/** How long one map stands for, by speed: always longer than it takes to arrive. */
const LENGTHS: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 1_800, lengthMs: HOUR_MS },
  { upToSpeed: 7_200, lengthMs: STEP_MS },
  { upToSpeed: 21_600, lengthMs: 2 * STEP_MS },
  { upToSpeed: 86_400, lengthMs: 8 * STEP_MS },
];

/** The worker keeps the fields next to now, which serve for three hours and are needed each hour. */
const WORKER_IDLE_MS = 65 * 60_000;

export type WeatherArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  loadMap?: LoadWeatherMap;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

const loadInWorker: LoadWeatherMap = createArchiveWorkerClient(
  () => new Worker(new URL("./weather.worker.ts", import.meta.url), { type: "module" }),
  WORKER_IDLE_MS,
);

/** When and how often what is shown of the weather is read. */
const WEATHER_TIMING: Omit<ArchiveSource<unknown>, "load" | "discard"> = {
  retain: 12,
  // At one day per second the next map may come late, and the last one is better than none.
  holdMs: 72 * HOUR_MS,
  minGapMs: 250,
  // The last forecast that starts before a time is out within eight hours of its start.
  settleMs: 14 * HOUR_MS,
  refreshMs: HOUR_MS,
  plan({ utcMs, speed }, wallMs) {
    const latestMs = wallMs + WEATHER_AHEAD_MS;
    if (utcMs < PAST_WEATHER_FROM_MS) return { none: "before" };
    if (utcMs > latestMs) return { none: "future" };
    const pace = Math.abs(speed);
    const length = LENGTHS.find(({ upToSpeed }) => pace <= upToSpeed);
    if (length === undefined) return { none: "fast" };
    const slots = regularSlots(utcMs, length.lengthMs, pace > 1 ? 1 : 0);
    return { slots: slots.filter((slot) => slot.fromMs <= latestMs) };
  },
};

/** The time in a slot that it is shown by: its middle, or the last before that with a field of its own. */
export function weatherTimeOf({ fromMs, toMs }: ArchiveSlot, wallMs: number): number {
  const middleMs = (fromMs + toMs) / 2;
  if (toMs <= FORECASTS_FROM_MS) return Math.floor(middleMs / HOUR_MS) * HOUR_MS;
  const atMs = toMs - fromMs < STEP_MS ? middleMs : Math.floor(middleMs / STEP_MS) * STEP_MS;
  const latestMs = Math.floor((wallMs + WEATHER_AHEAD_MS) / STEP_MS) * STEP_MS;
  return Math.min(atMs, latestMs);
}

// A function cannot be sent to a worker, so a given one is used here.
const mapLoaderOf = ({ loadMap, fetchFn }: WeatherArchiveDeps): LoadWeatherMap =>
  loadMap ??
  (fetchFn !== undefined || typeof Worker === "undefined"
    ? createWeatherMapLoader(fetchFn)
    : loadInWorker);

export function airTemperatureArchiveSource(
  deps: WeatherArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadMap = mapLoaderOf(deps);
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));
  return {
    ...WEATHER_TIMING,
    async load(slot, signal) {
      const wallMs = nowMs();
      const atMs = weatherTimeOf(slot, wallMs);
      const map = await loadMap({ kind: "airTemperature", atMs, wallMs }, signal);
      if (map?.kind !== "airTemperature") return null;
      return {
        sourceId: AIR_TEMPERATURE_SOURCE_ID,
        versionId: `airTemperature-${slot.key}-${map.runMs}`,
        src: createObjectURL(
          new Blob([map.png as Uint8Array<ArrayBuffer>], { type: "image/png" }),
        ),
        validTimeMs: atMs,
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: "image/png",
        origin: "archive",
        airTemperature: map.field,
        ...(map.runMs === null ? {} : { forecastRunMs: map.runMs }),
      };
    },
    discard: ({ src }) => revokeObjectURL(src),
  };
}

export type AirPressureView = Readonly<{
  validTimeMs: number;
  forecastRunMs?: number;
  origin: "archive" | "fixture";
  isobars: readonly Isobar[];
  centers: readonly PressureCenter[];
  field: NumberField;
}>;

export function airPressureArchiveSource(
  deps: WeatherArchiveDeps = {},
): ArchiveSource<AirPressureView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadMap = mapLoaderOf(deps);
  return {
    ...WEATHER_TIMING,
    async load(slot, signal) {
      const wallMs = nowMs();
      const atMs = weatherTimeOf(slot, wallMs);
      const map = await loadMap({ kind: "airPressure", atMs, wallMs }, signal);
      if (map?.kind !== "airPressure") return null;
      const { isobars, centers, field, runMs } = map;
      return {
        validTimeMs: atMs,
        ...(runMs === null ? {} : { forecastRunMs: runMs }),
        origin: "archive",
        isobars,
        centers,
        field,
      };
    },
  };
}

export type WindView = Readonly<{
  validTimeMs: number;
  forecastRunMs?: number;
  origin: "archive" | "fixture";
  wind: WindField;
  gust: NumberField | null;
}>;

export function windArchiveSource(
  kind: WindKind,
  deps: WeatherArchiveDeps = {},
): ArchiveSource<WindView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadMap = mapLoaderOf(deps);
  return {
    ...WEATHER_TIMING,
    async load(slot, signal) {
      const wallMs = nowMs();
      const atMs = weatherTimeOf(slot, wallMs);
      // They are almost half of it all, and only for a click, which needs the time to go slowly.
      const hasGusts = kind === "wind" && slot.toMs - slot.fromMs <= HOUR_MS;
      const map = await loadMap({ kind, atMs, wallMs, hasGusts }, signal);
      if (map?.kind !== kind) return null;
      const { wind, gust, runMs } = map;
      return {
        validTimeMs: atMs,
        ...(runMs === null ? {} : { forecastRunMs: runMs }),
        origin: "archive",
        wind,
        gust,
      };
    },
  };
}
