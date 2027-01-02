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
 * The air at cities and pins at the time shown, from Open-Meteo, which serves the models of the Copernicus
 * Atmosphere Monitoring Service.
 *
 * A place costs one call of the free limit, for a day as for two weeks, and with every part of both indices.
 * So two weeks are read at once, and another index needs no request.
 */

import {
  AIR_POLLUTANTS,
  AIR_QUALITY_SCALES,
  NO_INDEX,
  type AirPlace,
  type AirPollutant,
  type AirQualityScale,
  type AirQualitySeries,
  type AirQualitySpan,
} from "../core/airQuality";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";

/** Cities and pins are read apart, so that a new pin does not ask for the cities again. */
export const AIR_QUALITY_SOURCE_IDS = {
  cities: "open-meteo.air-quality.cities",
  pins: "open-meteo.air-quality.pins",
} as const;
export type AirQualityPlaces = keyof typeof AIR_QUALITY_SOURCE_IDS;

const SERVICE_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const SLOT_MS = 14 * DAY_MS;
/** That of the world model. */
const STEP_MS = 3 * HOUR_MS;
/** The model of Europe begins here... */
const FIRST_MS = Date.UTC(2013, 0, 1);
/** ...and that of the world here. */
const FIRST_IN_WORLD_MS = Date.UTC(2022, 7, 4);
/** Numbers end about four and a half days ahead. */
const AHEAD_MS = 4 * DAY_MS;
/** Later days than this may not be asked for. */
const LAST_DAY_AHEAD_MS = 5 * DAY_MS;
/** In seconds a second: two weeks then last some minutes. Faster, the free limit would not do. */
const TOO_FAST = 3_600;
/** The next two weeks are asked for this long before they are reached. */
const READ_AHEAD_SECONDS = 600;
/** In one request, so that its address stays short. */
const PLACES_AT_ONCE = 100;
const TIMEOUT_MS = 45_000;
/** What the model of Europe covers. */
const EUROPE = { west: -25, east: 45, south: 30, north: 72 };

export type AirQualityView = AirQualitySpan & Readonly<{ origin: "archive" | "fixture" }>;

export function airQualityArchiveSource(
  which: AirQualityPlaces,
  deps: Readonly<{
    loadPlaces: () => Promise<readonly AirPlace[]>;
    fetchFn?: LiveHttpFetchFn;
    nowMs?: () => number;
    /** Time for a pin that is being typed to be finished, before it is asked for. */
    waitMs?: number;
  }>,
): ArchiveSource<AirQualityView> {
  const nowMs = deps.nowMs ?? Date.now;
  return {
    retain: 3,
    holdMs: 0,
    // Both together stay below 600 calls a minute.
    minGapMs: which === "cities" ? 30_000 : 20_000,
    settleMs: DAY_MS,
    refreshMs: 6 * HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_MS) return { none: "before" };
      if (utcMs > wallMs + AHEAD_MS) return { none: "future" };
      if (Math.abs(speed) > TOO_FAST) return { none: "fast" };
      const aheadMs = Math.max(-SLOT_MS, Math.min(SLOT_MS, speed * READ_AHEAD_SECONDS * 1000));
      const [now] = regularSlots(utcMs, SLOT_MS, 0);
      const [next] = regularSlots(utcMs + aheadMs, SLOT_MS, 0);
      const isNextKnown = next!.toMs > FIRST_MS && next!.fromMs <= wallMs + AHEAD_MS;
      return { slots: next!.key !== now!.key && isNextKnown ? [now!, next!] : [now!] };
    },
    async load(slot, signal) {
      if (deps.waitMs) await new Promise((resolve) => setTimeout(resolve, deps.waitMs));
      const all = await deps.loadPlaces();
      const places = slot.toMs <= FIRST_IN_WORLD_MS ? all.filter(isInEurope) : all;
      const series: AirQualitySeries[] = [];
      for (let i = 0; i < places.length; i += PLACES_AT_ONCE) {
        const some = places.slice(i, i + PLACES_AT_ONCE);
        const result = await fetchLiveHttpBytes({
          url: airQualityUrl(some, slot, nowMs()),
          acceptContentTypes: ["application/json"],
          signal,
          timeoutMs: TIMEOUT_MS,
          ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
        });
        if (!result.ok) throw new Error(result.error);
        series.push(...readAirQuality(JSON.parse(new TextDecoder().decode(result.bytes)), some, slot));
      }
      if (series.length === 0) return null;
      return { ...spanOf(slot), series, origin: "archive" };
    },
  };
}

const spanOf = ({ fromMs, toMs }: ArchiveSlot) => ({
  fromMs,
  stepMs: STEP_MS,
  steps: (toMs - fromMs) / STEP_MS,
});

const isInEurope = ({ lonDeg, latDeg }: AirPlace): boolean =>
  lonDeg >= EUROPE.west && lonDeg <= EUROPE.east && latDeg >= EUROPE.south && latDeg <= EUROPE.north;

const day = (utcMs: number): string => new Date(utcMs).toISOString().slice(0, 10);

const PARTS: readonly { scale: AirQualityScale; pollutant: AirPollutant; name: string }[] =
  AIR_QUALITY_SCALES.flatMap((scale) =>
    AIR_POLLUTANTS.filter((p) => scale === "us" || p !== "carbon_monoxide").map((pollutant) => ({
      scale,
      pollutant,
      name: `${scale}_aqi_${pollutant}`,
    })),
  );

/** Places go out to a tenth of a degree only, which is as fine as the models are. */
export function airQualityUrl(
  places: readonly AirPlace[],
  { fromMs, toMs }: ArchiveSlot,
  wallMs: number,
): string {
  const list = (numbers: readonly number[]) => numbers.map((n) => n.toFixed(1)).join();
  return [
    `${SERVICE_URL}?latitude=${list(places.map(({ latDeg }) => latDeg))}`,
    `longitude=${list(places.map(({ lonDeg }) => lonDeg))}`,
    `hourly=${PARTS.map(({ name }) => name).join()}`,
    `start_date=${day(Math.max(fromMs, FIRST_MS))}`,
    `end_date=${day(Math.min(toMs - 1, wallMs + LAST_DAY_AHEAD_MS))}`,
    "temporal_resolution=hourly_3",
    "timeformat=unixtime",
  ].join("&");
}

/** Reads the answer for `places`, in their order. Those with no number at all are left out. */
export function readAirQuality(
  answer: unknown,
  places: readonly AirPlace[],
  slot: ArchiveSlot,
): AirQualitySeries[] {
  // For a single place it is not a list.
  const answers: unknown[] = Array.isArray(answer) ? answer : [answer];
  if (answers.length !== places.length) throw new Error("not the air at the places asked for");
  const { steps } = spanOf(slot);
  return answers.flatMap((one, n): AirQualitySeries[] => {
    const hourly = record(record(one).hourly);
    const times = numbersOf(hourly.time);
    const parts = {
      us: new Int16Array(AIR_POLLUTANTS.length * steps).fill(NO_INDEX),
      european: new Int16Array(AIR_POLLUTANTS.length * steps).fill(NO_INDEX),
    };
    let isKnown = false;
    for (const { scale, pollutant, name } of PARTS) {
      const from = AIR_POLLUTANTS.indexOf(pollutant) * steps;
      for (const [i, value] of numbersOf(hourly[name]).entries()) {
        const step = Math.floor((Number(times[i]) * 1000 - slot.fromMs) / STEP_MS);
        if (typeof value !== "number" || !(value >= 0) || !(step >= 0) || step >= steps) continue;
        parts[scale][from + step] = Math.min(Math.round(value), 32_767);
        isKnown = true;
      }
    }
    return isKnown ? [{ place: places[n]!, parts }] : [];
  });
}

function numbersOf(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) throw new Error("not a list of numbers");
  return value;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
