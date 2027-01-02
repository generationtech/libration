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
import type { FlowField, FlowKind } from "../core/flow";
import type { Waves } from "../core/seaState";
import { createArchiveWorkerClient } from "./archiveWorker";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { AIR_TEMPERATURE_SOURCE_ID } from "./dynamicEquirectSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";
import { PAST_CURRENTS_FROM_MS, PAST_CURRENTS_TO_MS } from "./pastSeaCurrents";
import { PAST_WEATHER_FROM_MS } from "./pastWeatherFields";
import { CURRENT_FORECASTS_FROM_MS, FORECASTS_FROM_MS, WEATHER_AHEAD_MS } from "./weatherFields";
import { createWeatherMapLoader, type LoadWeatherMap } from "./weatherMaps";

export const AIR_PRESSURE_SOURCE_ID = "ecmwf-air-pressure-v1";
export const FLOW_SOURCE_IDS = {
  wind: "ecmwf-wind-v1",
  jetStream: "ecmwf-jet-stream-v1",
  waves: "ecmwf-waves-v1",
  seaCurrents: "ecmwf-sea-currents-v1",
} as const satisfies Record<FlowKind, string>;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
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

type Timing = Omit<ArchiveSource<unknown>, "load" | "discard">;

/** When and how often what is shown of the weather is read. */
const WEATHER_TIMING: Timing = {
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

/**
 * Currents change slowly, and their files are large. The past ones are the means of whole days, and
 * between the last of those and the first forecast there is nothing.
 */
const CURRENTS_TIMING: Timing = {
  ...WEATHER_TIMING,
  retain: 6,
  plan(time, wallMs) {
    const { utcMs, speed } = time;
    if (utcMs < PAST_CURRENTS_FROM_MS) return { none: "before" };
    if (utcMs >= PAST_CURRENTS_TO_MS && utcMs < CURRENT_FORECASTS_FROM_MS) return { none: "missing" };
    const plan = WEATHER_TIMING.plan(time, wallMs);
    if ("none" in plan) return plan;
    const { fromMs, toMs } = plan.slots[0]!;
    const leastMs = utcMs < PAST_CURRENTS_TO_MS ? DAY_MS : STEP_MS;
    const slots = regularSlots(utcMs, Math.max(toMs - fromMs, leastMs), Math.abs(speed) > 1 ? 1 : 0);
    return {
      slots: slots.filter(
        (slot) =>
          slot.fromMs <= wallMs + WEATHER_AHEAD_MS &&
          (slot.toMs <= PAST_CURRENTS_TO_MS || slot.toMs > CURRENT_FORECASTS_FROM_MS),
      ),
    };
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

function pictureUrls({
  createObjectURL = (blob) => URL.createObjectURL(blob),
  revokeObjectURL = (url) => URL.revokeObjectURL(url),
}: WeatherArchiveDeps): { urlOf: (png: Uint8Array) => string; letGo: (url: string) => void } {
  return {
    urlOf: (png) =>
      createObjectURL(new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" })),
    letGo: revokeObjectURL,
  };
}

export function airTemperatureArchiveSource(
  deps: WeatherArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadMap = mapLoaderOf(deps);
  const { urlOf, letGo } = pictureUrls(deps);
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
        src: urlOf(map.png),
        validTimeMs: atMs,
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: "image/png",
        origin: "archive",
        airTemperature: map.field,
        ...(map.runMs === null ? {} : { forecastRunMs: map.runMs }),
      };
    },
    discard: ({ src }) => letGo(src),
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

export type FlowView = Readonly<{
  validTimeMs: number;
  forecastRunMs?: number;
  origin: "archive" | "fixture";
  flow: FlowField;
  gust: NumberField | null;
  /** Of waves alone: a picture of their height, and the numbers for a click. */
  waves?: Waves & Readonly<{ src: string }>;
}>;

export function flowArchiveSource(
  kind: FlowKind,
  deps: WeatherArchiveDeps = {},
): ArchiveSource<FlowView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadMap = mapLoaderOf(deps);
  const { urlOf, letGo } = pictureUrls(deps);
  return {
    ...(kind === "seaCurrents" ? CURRENTS_TIMING : WEATHER_TIMING),
    async load(slot, signal) {
      const wallMs = nowMs();
      const atMs = weatherTimeOf(slot, wallMs);
      // They are a third of it all or more, and only for a click, which needs the time to go slowly.
      const hasDetails = slot.toMs - slot.fromMs <= HOUR_MS;
      const map = await loadMap({ kind, atMs, wallMs, hasDetails }, signal);
      if (map?.kind !== kind) return null;
      const { flow, gust, waves, runMs } = map;
      return {
        validTimeMs: atMs,
        ...(runMs === null ? {} : { forecastRunMs: runMs }),
        origin: "archive",
        flow,
        gust,
        ...(waves && {
          waves: { src: urlOf(waves.png), height: waves.height, period: waves.period },
        }),
      };
    },
    discard({ waves }) {
      if (waves) letGo(waves.src);
    },
  };
}
