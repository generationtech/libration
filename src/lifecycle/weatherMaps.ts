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

import { thinField, type NumberField } from "../core/numberField";
import { paintAirTemperature } from "./airTemperatureImage";
import type { LoadInWorker } from "./archiveWorker";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { createWeatherFieldLoader, type WeatherFieldRequest } from "./weatherFields";

export type WeatherMap = Readonly<{
  png: Uint8Array;
  /** Fewer numbers than the picture is made of, for a click on it. */
  field: NumberField;
  runMs: number;
}>;

export type LoadWeatherMap = LoadInWorker<WeatherFieldRequest, WeatherMap>;

const CLICK_GRID_THINNING = 2;

export function createWeatherMapLoader(fetchFn?: LiveHttpFetchFn): LoadWeatherMap {
  const loadField = createWeatherFieldLoader(fetchFn);
  return async (request, signal) => {
    const loaded = await loadField(request, signal);
    if (loaded === null) return null;
    signal.throwIfAborted();
    return {
      png: paintAirTemperature(loaded.field),
      field: thinField(loaded.field, CLICK_GRID_THINNING),
      runMs: loaded.runMs,
    };
  };
}
