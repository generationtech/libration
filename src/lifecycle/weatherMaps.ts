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

/** Makes what the layers of the weather show out of its fields of numbers. */

import type { Isobar, PressureCenter } from "../core/airPressure";
import { waveFlowOf, type Waves } from "../core/seaState";
import { thinField, type NumberField } from "../core/numberField";
import type { FlowField, FlowKind } from "../core/flow";
import { isobarsOf, pressureCentersOf } from "./airPressureMap";
import type { LoadInWorker } from "./archiveWorker";
import { AIR_TEMPERATURE_SHADES, paintField, WAVE_HEIGHT_SHADES } from "./fieldImage";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import {
  createWeatherFieldLoader,
  type LoadWeatherFields,
  type WeatherFieldName,
} from "./weatherFields";
import type { WeatherMapKind } from "./weatherKinds";

export type AirTemperatureMap = Readonly<{
  kind: "airTemperature";
  png: Uint8Array;
  /** Fewer numbers than the map is made of, for a click on it. */
  field: NumberField;
}>;
export type AirPressureMap = Readonly<{
  kind: "airPressure";
  isobars: readonly Isobar[];
  centers: readonly PressureCenter[];
  /** Likewise. */
  field: NumberField;
}>;
export type FlowMap = Readonly<{
  kind: FlowKind;
  flow: FlowField;
  /** The strongest wind of the hours around the time; null where it is not known or was not asked for. */
  gust: NumberField | null;
  /** Of waves alone: their height in color, and the numbers for a click. */
  waves?: Waves & Readonly<{ png: Uint8Array }>;
}>;

/** With the start of the forecast it is from, or null when it is from none. */
export type WeatherMap = (AirTemperatureMap | AirPressureMap | FlowMap) &
  Readonly<{ runMs: number | null }>;

export type WeatherMapRequest = Readonly<{
  kind: WeatherMapKind;
  atMs: number;
  wallMs: number;
  /** With what only a click tells: the gusts of the wind, or the time between waves. */
  hasDetails?: boolean;
}>;

export type LoadWeatherMap = LoadInWorker<WeatherMapRequest, WeatherMap>;

/** The grid is finer than an arrow is long, or a click is exact. Currents of the sea are finer still. */
const THINNING = 2;

const NAMES: Readonly<Record<WeatherMapKind, readonly WeatherFieldName[]>> = {
  airTemperature: ["airTemperature"],
  airPressure: ["airPressure"],
  wind: ["windEast", "windNorth"],
  jetStream: ["jetEast", "jetNorth"],
  waves: ["waveHeight", "waveDirection"],
  seaCurrents: ["currentEast", "currentNorth"],
};

const DETAILS: Readonly<Partial<Record<WeatherMapKind, WeatherFieldName>>> = {
  wind: "gust",
  waves: "wavePeriod",
};

export function createWeatherMapLoader(
  fetchFn?: LiveHttpFetchFn,
  loadFields: LoadWeatherFields = createWeatherFieldLoader(fetchFn),
): LoadWeatherMap {
  return async ({ kind, hasDetails = false, ...when }, signal) => {
    const detail = hasDetails ? DETAILS[kind] : undefined;
    const [loaded, details] = await Promise.all([
      loadFields({ names: NAMES[kind], ...when }, signal),
      // The map is worth showing without them.
      detail ? loadFields({ names: [detail], ...when }, signal).catch(() => null) : null,
    ]);
    if (loaded === null) return null;
    signal.throwIfAborted();
    const { fields, runMs } = loaded;
    return { ...drawn(kind, fields, details?.fields[0] ?? null), runMs };
  };
}

function drawn(
  kind: WeatherMapKind,
  [field, second]: readonly NumberField[],
  detail: NumberField | null,
): AirTemperatureMap | AirPressureMap | FlowMap {
  if (kind === "seaCurrents") return { kind, flow: { east: field!, north: second! }, gust: null };
  const thinned = thinField(field!, THINNING);
  const thinnedDetail = detail && thinField(detail, THINNING);
  switch (kind) {
    case "airTemperature":
      return { kind, png: paintField(field!, AIR_TEMPERATURE_SHADES), field: thinned };
    case "airPressure":
      return {
        kind,
        isobars: isobarsOf(field!),
        centers: pressureCentersOf(field!),
        field: thinned,
      };
    case "wind":
    case "jetStream":
      return {
        kind,
        flow: { east: thinned, north: thinField(second!, THINNING) },
        gust: thinnedDetail,
      };
    case "waves":
      return {
        kind,
        flow: waveFlowOf(thinned, thinField(second!, THINNING)),
        gust: null,
        waves: {
          png: paintField(field!, WAVE_HEIGHT_SHADES),
          height: thinned,
          period: thinnedDetail,
        },
      };
  }
}

/** The memory a map takes, to be handed from one thread to the other. */
export function buffersOf(map: WeatherMap): ArrayBuffer[] {
  return arraysOf(map).map(({ buffer }) => buffer as ArrayBuffer);
}

function arraysOf(map: WeatherMap): ArrayBufferView[] {
  switch (map.kind) {
    case "airTemperature":
      return [map.field.values, map.png];
    case "airPressure":
      return [
        map.field.values,
        ...map.isobars.flatMap(({ lines }) => lines.flatMap(({ lonLat }) => lonLat)),
      ];
    default: {
      const { flow, gust, waves } = map;
      const fields = [flow.east, flow.north, gust, waves?.height, waves?.period];
      const arrays: ArrayBufferView[] = fields.flatMap((field) => (field ? [field.values] : []));
      return waves ? [...arrays, waves.png] : arrays;
    }
  }
}
