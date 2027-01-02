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
 * The weather at any time as fields of numbers, from the forecasts that ECMWF gives away, and
 * before those from ERA5 (`pastWeatherFields.ts`).
 *
 * A new forecast starts every six hours, and has a field every three hours from its start. The one
 * with the latest start before the time asked about is used, so that what is told of the past is
 * as close to what was measured as a forecast gets. One file holds all the fields of one hour,
 * 100 MB of them; an index says where in it each is, and only that part is read.
 */

import { mixFields, type NumberField } from "../core/numberField";
import { decodeGribField, type FieldUnit } from "./grib2";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { decodePastField, PAST_WEATHER_FROM_MS, pastFieldUrl } from "./pastWeatherFields";

const HOUR_MS = 3_600_000;
const STEP_MS = 3 * HOUR_MS;
const LONG_STEP_MS = 6 * HOUR_MS;
const RUN_EVERY_MS = 6 * HOUR_MS;

/** From here on the files have kept their names and their grid. Before it, ERA5 is used. */
export const FORECASTS_FROM_MS = Date.UTC(2024, 2, 1);
/** As far ahead as there always is a forecast for: one starts every 12 hours that reaches ten days. */
export const WEATHER_AHEAD_MS = 9 * 24 * HOUR_MS;

/** The forecasts of noon and midnight, and the shorter ones between them. */
const MAIN_RUN = { publishedAfterMs: 8 * HOUR_MS, everyStepToMs: 144 * HOUR_MS, reachMs: 240 * HOUR_MS };
const SHORT_RUN = { publishedAfterMs: 7 * HOUR_MS, everyStepToMs: 90 * HOUR_MS, reachMs: 90 * HOUR_MS };
/** From when on the short ones are filed beside the main ones. */
const SHORT_RUNS_MOVED_MS = Date.UTC(2026, 4, 12);

/** How many forecasts are tried when the newest is late. */
const TRIED_RUNS = 3;
const FILES_URL = "https://storage.googleapis.com/ecmwf-open-data/";
const CONTENT_TYPE = "application/octet-stream";
const TIMEOUT_MS = 45_000;
const KEPT_FIELDS = 8;
const KEPT_INDEXES = 16;

export const WEATHER_FIELD_KINDS = ["airTemperature", "airPressure"] as const;
export type WeatherFieldKind = (typeof WEATHER_FIELD_KINDS)[number];

/** The name of a field in the files and in ERA5, and how it is kept: in °C to a hundredth, and in hPa to a tenth. */
const FIELDS: Readonly<Record<WeatherFieldKind, Readonly<{ param: string; pastName: string; unit: FieldUnit }>>> = {
  airTemperature: {
    param: "2t",
    pastName: "2m_temperature",
    unit: { step: 0.01, zeroInSource: 273.15, oneInSource: 1 },
  },
  airPressure: {
    param: "msl",
    pastName: "mean_sea_level_pressure",
    unit: { step: 0.1, zeroInSource: 0, oneInSource: 100 },
  },
};

export type WeatherField = Readonly<{
  field: NumberField;
  /** When the forecast started that the later of its two parts is from; null when it is from ERA5. */
  runMs: number | null;
}>;

export type WeatherFieldRequest = Readonly<{
  kind: WeatherFieldKind;
  atMs: number;
  wallMs: number;
}>;

/** Null when there is no forecast for that time; rejects when it could not be read. */
export type LoadWeatherField = (
  request: WeatherFieldRequest,
  signal: AbortSignal,
) => Promise<WeatherField | null>;

const floorTo = (ms: number, lengthMs: number): number => Math.floor(ms / lengthMs) * lengthMs;
const isMainRun = (runMs: number): boolean => runMs % (2 * RUN_EVERY_MS) === 0;

/** The starts of the forecasts that should be out and have a field for just that time, newest first. */
export function forecastRunsFor(validMs: number, wallMs: number): number[] {
  const runs: number[] = [];
  let runMs = floorTo(Math.min(validMs, wallMs), RUN_EVERY_MS);
  const oldestMs = Math.max(FORECASTS_FROM_MS, validMs - MAIN_RUN.reachMs);
  for (; runMs >= oldestMs && runs.length < TRIED_RUNS; runMs -= RUN_EVERY_MS) {
    const { publishedAfterMs, everyStepToMs, reachMs } = isMainRun(runMs) ? MAIN_RUN : SHORT_RUN;
    const aheadMs = validMs - runMs;
    const hasStep =
      aheadMs <= reachMs && aheadMs % (aheadMs <= everyStepToMs ? STEP_MS : LONG_STEP_MS) === 0;
    if (hasStep && runMs + publishedAfterMs <= wallMs) runs.push(runMs);
  }
  return runs;
}

/** The two times nearest to an instant that there are fields for. They are the same on the hour. */
export function fieldTimesAround(atMs: number, wallMs: number): readonly [number, number] | null {
  for (const stepMs of [STEP_MS, LONG_STEP_MS]) {
    const before = floorTo(atMs, stepMs);
    const after = before === atMs ? before : before + stepMs;
    if (forecastRunsFor(before, wallMs).length > 0 && forecastRunsFor(after, wallMs).length > 0) {
      return [before, after];
    }
  }
  return null;
}

/** Without its ending. */
export function forecastFileUrl(runMs: number, validMs: number): string {
  const iso = new Date(runMs).toISOString();
  const day = iso.slice(0, 10).replace(/-/g, "");
  const hour = iso.slice(11, 13);
  const stream = isMainRun(runMs) || runMs >= SHORT_RUNS_MOVED_MS ? "oper" : "scda";
  const step = (validMs - runMs) / HOUR_MS;
  return `${FILES_URL}${day}/${hour}z/ifs/0p25/${stream}/${day}${hour}0000-${step}h-${stream}-fc`;
}

type Part = Readonly<{ offset: number; length: number }>;
type FileIndex = ReadonlyMap<string, Part>;

/** Where in a file the fields near the ground are, from its index: one entry to a line. */
export function readForecastIndex(text: string): FileIndex {
  const parts = new Map<string, Part>();
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    const entry = JSON.parse(line) as Readonly<Record<string, unknown>>;
    const { param, levtype, _offset: offset, _length: length } = entry;
    if (levtype !== "sfc" || typeof param !== "string") continue;
    if (Number.isSafeInteger(offset) && Number.isSafeInteger(length)) {
      parts.set(param, { offset: offset as number, length: length as number });
    }
  }
  return parts;
}

/** Keeps the last few of what was read: the fields next to now serve for three hours. */
export function createWeatherFieldLoader(fetchFn?: LiveHttpFetchFn): LoadWeatherField {
  const fields = new Map<string, NumberField>();
  const indexes = new Map<string, FileIndex>();

  /** Null when there is no such file. */
  const read = async (
    url: string,
    signal: AbortSignal,
    part?: Part,
  ): Promise<Uint8Array | null> => {
    const result = await fetchLiveHttpBytes({
      url,
      acceptContentTypes: [CONTENT_TYPE],
      timeoutMs: TIMEOUT_MS,
      signal,
      ...(part ? { headers: { Range: `bytes=${part.offset}-${part.offset + part.length - 1}` } } : {}),
      ...(fetchFn ? { fetchFn } : {}),
    });
    if (result.ok) return result.bytes;
    if (result.status === 404) return null;
    throw new Error(result.error);
  };

  const fieldAt = async (
    kind: WeatherFieldKind,
    validMs: number,
    wallMs: number,
    signal: AbortSignal,
  ): Promise<WeatherField | null> => {
    const { param, unit } = FIELDS[kind];
    for (const runMs of forecastRunsFor(validMs, wallMs)) {
      const url = forecastFileUrl(runMs, validMs);
      const key = `${param}:${url}`;
      const known = fields.get(key);
      if (known) {
        // Kept longest when used last.
        keep(fields, key, known, KEPT_FIELDS);
        return { field: known, runMs };
      }
      let index = indexes.get(url);
      if (!index) {
        const bytes = await read(`${url}.index`, signal);
        if (bytes === null) continue;
        index = readForecastIndex(new TextDecoder().decode(bytes));
        keep(indexes, url, index, KEPT_INDEXES);
      }
      const part = index.get(param);
      const bytes = part ? await read(`${url}.grib2`, signal, part) : null;
      if (bytes === null) continue;
      const field = decodeGribField(bytes, unit);
      keep(fields, key, field, KEPT_FIELDS);
      return { field, runMs };
    }
    return null;
  };

  /** ERA5 has every hour, so nothing is mixed. */
  const pastFieldAt = async (
    kind: WeatherFieldKind,
    validMs: number,
    signal: AbortSignal,
  ): Promise<WeatherField | null> => {
    const { pastName, unit } = FIELDS[kind];
    const url = pastFieldUrl(pastName, validMs);
    let field = fields.get(url);
    if (!field) {
      const bytes = await read(url, signal);
      if (bytes === null) return null;
      field = decodePastField(bytes, unit);
    }
    keep(fields, url, field, KEPT_FIELDS);
    return { field, runMs: null };
  };

  return async ({ kind, atMs, wallMs }, signal) => {
    if (atMs < PAST_WEATHER_FROM_MS) return null;
    if (atMs < FORECASTS_FROM_MS) return pastFieldAt(kind, floorTo(atMs, HOUR_MS), signal);
    const times = fieldTimesAround(atMs, wallMs);
    if (times === null) return null;
    const [beforeMs, afterMs] = times;
    const [before, after] = await Promise.all(
      (beforeMs === afterMs ? [beforeMs] : times).map((ms) => fieldAt(kind, ms, wallMs, signal)),
    );
    if (!before || after === null) return null;
    if (after === undefined) return before;
    const share = (atMs - beforeMs) / (afterMs - beforeMs);
    return { field: mixFields(before.field, after.field, share), runMs: after.runMs };
  };
}

function keep<Value>(kept: Map<string, Value>, key: string, value: Value, most: number): void {
  kept.delete(key);
  kept.set(key, value);
  if (kept.size > most) kept.delete(kept.keys().next().value!);
}
