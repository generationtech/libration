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
import { isobarsOf, pressureCentersOf } from "./airPressureMap";
import { paintAirTemperature } from "./airTemperatureImage";
import type { LoadInWorker } from "./archiveWorker";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { createWeatherFieldLoader, type WeatherFieldKind, type WeatherFieldRequest } from "./weatherFields";

export type AirTemperatureMap = Readonly<{ kind: "airTemperature"; png: Uint8Array }>;
export type AirPressureMap = Readonly<{
  kind: "airPressure";
  isobars: readonly Isobar[];
  centers: readonly PressureCenter[];
}>;

export type WeatherMap = (AirTemperatureMap | AirPressureMap) &
  Readonly<{
    /** Fewer numbers than the map is made of, for a click on it. */
    field: NumberField;
    runMs: number | null;
  }>;

export type LoadWeatherMap = LoadInWorker<WeatherFieldRequest, WeatherMap>;

const CLICK_GRID_THINNING = 2;

export function createWeatherMapLoader(fetchFn?: LiveHttpFetchFn): LoadWeatherMap {
  const loadField = createWeatherFieldLoader(fetchFn);
  return async (request, signal) => {
    const loaded = await loadField(request, signal);
    if (loaded === null) return null;
    signal.throwIfAborted();
    const { field, runMs } = loaded;
    return { ...drawn(request.kind, field), field: thinField(field, CLICK_GRID_THINNING), runMs };
  };
}

function drawn(kind: WeatherFieldKind, field: NumberField): AirTemperatureMap | AirPressureMap {
  return kind === "airTemperature"
    ? { kind, png: paintAirTemperature(field) }
    : { kind, isobars: isobarsOf(field), centers: pressureCentersOf(field) };
}

/** The memory a map takes, to be handed from one thread to the other. */
export function buffersOf(map: WeatherMap): ArrayBuffer[] {
  const own =
    map.kind === "airTemperature"
      ? [map.png]
      : map.isobars.flatMap(({ lines }) => lines.flatMap(({ lonLat }) => lonLat));
  return [map.field.values, ...own].map(({ buffer }) => buffer as ArrayBuffer);
}
