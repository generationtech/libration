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

/** Where the air quality is asked for: at great cities, and at the pins that are on. */

import {
  resolveCitiesForPins,
  resolveEnabledCustomPinsForMap,
  type AppConfig,
} from "../config/appConfig";
import { airQualityCities, type AirPlace } from "../core/airQuality";
import { loadCityMap } from "./earthMapData";

/** Each costs a call of the free limit. */
const MOST_PINS = 40;

/** The user's own first. */
export function airQualityPins(config: AppConfig): AirPlace[] {
  return [
    ...resolveEnabledCustomPinsForMap(config).map(({ label, latitude, longitude }) => ({
      lonDeg: longitude,
      latDeg: latitude,
      name: label.trim() || "your pin",
      isPin: true,
    })),
    ...resolveCitiesForPins(config).map(({ name, latitude, longitude }) => ({
      lonDeg: longitude,
      latDeg: latitude,
      name,
      isPin: true,
    })),
  ].slice(0, MOST_PINS);
}

let cities: AirPlace[] | null = null;

export async function loadAirQualityCities(): Promise<readonly AirPlace[]> {
  cities ??= airQualityCities((await loadCityMap()).places);
  return cities;
}
