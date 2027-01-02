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
 * before those from ERA5 (`pastWeatherFields.ts`), or for currents of the sea from GLORYS12
 * (`pastSeaCurrents.ts`).
 *
 * A new forecast starts every six hours, and has a field every three hours from its start. The one
 * with the latest start before the time asked about is used, so that what is told of the past is
 * as close to what was measured as a forecast gets. One file holds all the fields of one hour,
 * 100 MB of them; an index says where in it each is, and only that part is read.
 */

import { GAP, mixFields, type NumberField } from "../core/numberField";
import { decodeGribField, type FieldUnit } from "./grib2";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { decodePastCurrent, pastCurrentUrl, type PastCurrentName } from "./pastSeaCurrents";
import {
  decodePastField,
  PAST_HEIGHTS_HEAD,
  PAST_WEATHER_FROM_MS,
  pastFieldUrl,
  pastHeightPart,
} from "./pastWeatherFields";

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
/** Enough for all layers of the weather at once, each with the fields on both sides of now. */
const KEPT_FIELDS = 16;
const KEPT_INDEXES = 16;

export type WeatherFieldName =
  | "airTemperature"
  | "airPressure"
  | "windEast"
  | "windNorth"
  | "gust"
  | "jetEast"
  | "jetNorth"
  | "waveHeight"
  | "waveDirection"
  | "wavePeriod"
  | "currentEast"
  | "currentNorth";

/** The first forecast with the currents of the sea starts then. */
export const CURRENT_FORECASTS_FROM_MS = Date.UTC(2024, 10, 12, 6);

/** The height of the jet stream, by the pressure of the air there: some ten kilometers up. */
const JET_HPA = 250;

/** Kept to a hundredth of a meter per second. */
const WIND_UNIT: FieldUnit = { step: 0.01, zeroInSource: 0, oneInSource: 1 };

/** In meters, and in seconds. */
const WAVE_UNIT: FieldUnit = { step: 0.01, zeroInSource: 0, oneInSource: 1, inGaps: GAP };

/** The direction waves come from, in degrees. */
const WAVE_DIRECTION_UNIT: FieldUnit = { ...WAVE_UNIT, step: 0.1 };

/** In meters per second. Nothing flows on land, so that what is next to it can still be mixed. */
const CURRENT_UNIT: FieldUnit = { step: 0.001, zeroInSource: 0, oneInSource: 1, inGaps: 0 };

/** The names of a field in the files and in ERA5, and how it is kept: in °C to a hundredth, and in hPa to a tenth. */
const FIELDS: Readonly<
  Record<
    WeatherFieldName,
    Readonly<{
      /** Any of these, in an index as `readForecastIndex` reads it. */
      params: readonly string[];
      /** From ERA5, or a current from GLORYS12. Null when it is read from neither. */
      past: Readonly<{ name: string; hPa?: number }> | Readonly<{ current: PastCurrentName }> | null;
      unit: FieldUnit;
      /** Set when it is a direction. */
      isAngle?: true;
      /** Set when it is in the files of the waves. */
      isOfWaves?: true;
      /** Set when it tells of the hours up to its time, and not of that time alone. */
      isOfHoursBefore?: true;
    }>
  >
> = {
  airTemperature: {
    params: ["2t"],
    past: { name: "2m_temperature" },
    unit: { step: 0.01, zeroInSource: 273.15, oneInSource: 1 },
  },
  airPressure: {
    params: ["msl"],
    past: { name: "mean_sea_level_pressure" },
    unit: { step: 0.1, zeroInSource: 0, oneInSource: 100 },
  },
  windEast: { params: ["10u"], past: { name: "10m_u_component_of_wind" }, unit: WIND_UNIT },
  windNorth: { params: ["10v"], past: { name: "10m_v_component_of_wind" }, unit: WIND_UNIT },
  // In the files since November 2024, and by another name in some of them.
  gust: { params: ["10fg", "10fg3"], past: null, unit: WIND_UNIT, isOfHoursBefore: true },
  jetEast: {
    params: [`u:${JET_HPA}`],
    past: { name: "u_component_of_wind", hPa: JET_HPA },
    unit: WIND_UNIT,
  },
  jetNorth: {
    params: [`v:${JET_HPA}`],
    past: { name: "v_component_of_wind", hPa: JET_HPA },
    unit: WIND_UNIT,
  },
  waveHeight: {
    params: ["swh"],
    past: { name: "significant_height_of_combined_wind_waves_and_swell" },
    unit: WAVE_UNIT,
    isOfWaves: true,
  },
  waveDirection: {
    params: ["mwd"],
    past: { name: "mean_wave_direction" },
    unit: WAVE_DIRECTION_UNIT,
    isAngle: true,
    isOfWaves: true,
  },
  wavePeriod: {
    params: ["mwp"],
    past: { name: "mean_wave_period" },
    unit: WAVE_UNIT,
    isOfWaves: true,
  },
  // In the files since November 2024.
  currentEast: { params: ["sve"], past: { current: "uo" }, unit: CURRENT_UNIT },
  currentNorth: { params: ["svn"], past: { current: "vo" }, unit: CURRENT_UNIT },
};

export type WeatherFields = Readonly<{
  /** In the order they were asked for. */
  fields: readonly NumberField[];
  /** When the forecast started that the later of their two parts is from; null when they are from ERA5. */
  runMs: number | null;
}>;

export type WeatherFieldsRequest = Readonly<{
  /** All of them from the same forecast, and all of them of waves or none. */
  names: readonly WeatherFieldName[];
  atMs: number;
  wallMs: number;
}>;

/** Null when there is no forecast for that time, or not one with all of the fields; rejects when it could not be read. */
export type LoadWeatherFields = (
  request: WeatherFieldsRequest,
  signal: AbortSignal,
) => Promise<WeatherFields | null>;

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

/** Without its ending. Waves have files of their own. */
export function forecastFileUrl(runMs: number, validMs: number, isOfWaves = false): string {
  const iso = new Date(runMs).toISOString();
  const day = iso.slice(0, 10).replace(/-/g, "");
  const hour = iso.slice(11, 13);
  const isFiledAsMain = isMainRun(runMs) || runMs >= SHORT_RUNS_MOVED_MS;
  const stream = isOfWaves ? (isFiledAsMain ? "wave" : "scwv") : isFiledAsMain ? "oper" : "scda";
  const step = (validMs - runMs) / HOUR_MS;
  return `${FILES_URL}${day}/${hour}z/ifs/0p25/${stream}/${day}${hour}0000-${step}h-${stream}-fc`;
}

type Part = Readonly<{ offset: number; length: number }>;
type FileIndex = ReadonlyMap<string, Part>;

/**
 * Where in a file its fields are, from its index: one entry to a line. Fields near the ground go by
 * their name, and those at a height by name and pressure, such as `u:250`.
 */
export function readForecastIndex(text: string): FileIndex {
  const parts = new Map<string, Part>();
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    const entry = JSON.parse(line) as Readonly<Record<string, unknown>>;
    const { param, levtype, levelist, _offset: offset, _length: length } = entry;
    if (typeof param !== "string" || (levtype !== "sfc" && levtype !== "pl")) continue;
    if (Number.isSafeInteger(offset) && Number.isSafeInteger(length)) {
      const key = levtype === "pl" ? `${param}:${String(levelist)}` : param;
      parts.set(key, { offset: offset as number, length: length as number });
    }
  }
  return parts;
}

/** Keeps the last few of what was read: the fields next to now serve for three hours. */
export function createWeatherFieldLoader(fetchFn?: LiveHttpFetchFn): LoadWeatherFields {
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

  /** One that was read before, or what `load` reads. What was used last is kept longest. */
  const keptField = async (
    key: string,
    load: () => Promise<NumberField | null>,
  ): Promise<NumberField | null> => {
    const field = fields.get(key) ?? (await load());
    if (field) keep(fields, key, field, KEPT_FIELDS);
    return field;
  };

  const indexOf = async (url: string, signal: AbortSignal): Promise<FileIndex | null> => {
    const known = indexes.get(url);
    if (known) return known;
    const bytes = await read(`${url}.index`, signal);
    if (bytes === null) return null;
    const index = readForecastIndex(new TextDecoder().decode(bytes));
    keep(indexes, url, index, KEPT_INDEXES);
    return index;
  };

  /** All of them from the newest of the forecasts that has them all. */
  const fieldsAt = async (
    names: readonly WeatherFieldName[],
    validMs: number,
    runs: readonly number[],
    signal: AbortSignal,
  ): Promise<WeatherFields | null> => {
    for (const runMs of runs) {
      const url = forecastFileUrl(runMs, validMs, FIELDS[names[0]!].isOfWaves);
      const index = await indexOf(url, signal);
      const parts = names.map((name) =>
        FIELDS[name].params.map((param) => index?.get(param)).find((part) => part !== undefined),
      );
      if (parts.includes(undefined)) continue;
      const found = await Promise.all(
        names.map((name, i) =>
          keptField(`${name}:${url}`, async () => {
            const bytes = await read(`${url}.grib2`, signal, parts[i]);
            return bytes && decodeGribField(bytes, FIELDS[name].unit);
          }),
        ),
      );
      if (isWhole(found)) return { fields: found, runMs };
    }
    return null;
  };

  /** ERA5 has every hour and GLORYS12 every day, so nothing is mixed. */
  const pastFieldAt = async (
    name: WeatherFieldName,
    validMs: number,
    signal: AbortSignal,
  ): Promise<NumberField | null> => {
    const { past, unit } = FIELDS[name];
    if (past === null) return null;
    if ("current" in past) {
      const currentUrl = pastCurrentUrl(past.current, validMs);
      if (currentUrl === null) return null;
      return keptField(currentUrl, async () => {
        const bytes = await read(currentUrl, signal);
        return bytes && decodePastCurrent(bytes, unit);
      });
    }
    const url = pastFieldUrl(past.name, validMs, past.hPa);
    const { hPa } = past;
    return keptField(hPa === undefined ? url : `${url}#${hPa}`, async () => {
      if (hPa === undefined) {
        const bytes = await read(url, signal);
        return bytes && decodePastField(bytes, unit);
      }
      const head = await read(url, signal, PAST_HEIGHTS_HEAD);
      const part = head && pastHeightPart(head, hPa);
      const bytes = part && (await read(url, signal, part));
      return bytes && part.decode(bytes, unit);
    });
  };

  return async ({ names, atMs, wallMs }, signal) => {
    if (atMs < PAST_WEATHER_FROM_MS) return null;
    if (atMs < FORECASTS_FROM_MS) {
      const hourMs = floorTo(atMs, HOUR_MS);
      const found = await Promise.all(names.map((name) => pastFieldAt(name, hourMs, signal)));
      return isWhole(found) ? { fields: found, runMs: null } : null;
    }
    const times = fieldTimesAround(atMs, wallMs);
    if (times === null) return null;
    const [beforeMs, afterMs] = times;
    if (names.some((name) => FIELDS[name].isOfHoursBefore)) {
      // The hours up to the later time hold this one. A forecast has none yet when it starts.
      const runs = forecastRunsFor(afterMs, wallMs).filter((runMs) => runMs < afterMs);
      return fieldsAt(names, afterMs, runs, signal);
    }
    const [before, after] = await Promise.all(
      (beforeMs === afterMs ? [beforeMs] : times).map((ms) =>
        fieldsAt(names, ms, forecastRunsFor(ms, wallMs), signal),
      ),
    );
    if (!before || after === null) return null;
    if (after === undefined) return before;
    const share = (atMs - beforeMs) / (afterMs - beforeMs);
    return {
      fields: before.fields.map((field, i) =>
        mixFields(field, after.fields[i]!, share, FIELDS[names[i]!].isAngle && 360 / field.step),
      ),
      runMs: after.runMs,
    };
  };
}

const isWhole = (fields: readonly (NumberField | null)[]): fields is readonly NumberField[] =>
  !fields.includes(null);

function keep<Value>(kept: Map<string, Value>, key: string, value: Value, most: number): void {
  kept.delete(key);
  kept.set(key, value);
  if (kept.size > most) kept.delete(kept.keys().next().value!);
}
