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
import { thinField, type NumberField } from "../core/numberField";
import type { FlowField, FlowKind } from "../core/flow";
import { isobarsOf, pressureCentersOf } from "./airPressureMap";
import { paintAirTemperature } from "./airTemperatureImage";
import type { LoadInWorker } from "./archiveWorker";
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
}>;

/** With the start of the forecast it is from, or null when it is from none. */
export type WeatherMap = (AirTemperatureMap | AirPressureMap | FlowMap) &
  Readonly<{ runMs: number | null }>;

export type WeatherMapRequest = Readonly<{
  kind: WeatherMapKind;
  atMs: number;
  wallMs: number;
  /** For wind near the ground alone. */
  hasGusts?: boolean;
}>;

export type LoadWeatherMap = LoadInWorker<WeatherMapRequest, WeatherMap>;

/** The grid is finer than an arrow is long, or a click is exact. */
const THINNING = 2;

const NAMES: Readonly<Record<WeatherMapKind, readonly WeatherFieldName[]>> = {
  airTemperature: ["airTemperature"],
  airPressure: ["airPressure"],
  wind: ["windEast", "windNorth"],
  jetStream: ["jetEast", "jetNorth"],
};

export function createWeatherMapLoader(
  fetchFn?: LiveHttpFetchFn,
  loadFields: LoadWeatherFields = createWeatherFieldLoader(fetchFn),
): LoadWeatherMap {
  return async ({ kind, hasGusts, ...when }, signal) => {
    const [loaded, gusts] = await Promise.all([
      loadFields({ names: NAMES[kind], ...when }, signal),
      // The wind is worth showing without them.
      hasGusts ? loadFields({ names: ["gust"], ...when }, signal).catch(() => null) : null,
    ]);
    if (loaded === null) return null;
    signal.throwIfAborted();
    const { fields, runMs } = loaded;
    return { ...drawn(kind, fields, gusts?.fields[0] ?? null), runMs };
  };
}

function drawn(
  kind: WeatherMapKind,
  [field, second]: readonly NumberField[],
  gust: NumberField | null,
): AirTemperatureMap | AirPressureMap | FlowMap {
  const thinned = thinField(field!, THINNING);
  switch (kind) {
    case "airTemperature":
      return { kind, png: paintAirTemperature(field!), field: thinned };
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
        gust: gust && thinField(gust, THINNING),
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
    case "wind":
    case "jetStream":
      return [map.flow.east, map.flow.north, ...(map.gust ? [map.gust] : [])].map(
        ({ values }) => values,
      );
  }
}
