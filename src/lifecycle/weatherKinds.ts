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

/** What the map can show of the weather field, each as a layer of its own. */
export const WEATHER_MAP_KINDS = [
  "airTemperature",
  "airPressure",
  "wind",
  "jetStream",
  "waves",
  "seaCurrents",
] as const;
export type WeatherMapKind = (typeof WEATHER_MAP_KINDS)[number];
