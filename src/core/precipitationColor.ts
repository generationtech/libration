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

/** The colours of rain and snow: the heavier it falls, the lighter and the more solid. */

export type PrecipitationKind = "rain" | "snow";
export type Rgba = readonly [red: number, green: number, blue: number, alpha01: number];

type Stop = readonly [mmPerHour: number, color: Rgba];

export const PRECIPITATION_STOPS: Readonly<Record<PrecipitationKind, readonly Stop[]>> = {
  rain: [
    [0.1, [38, 132, 190, 0.35]],
    [1, [64, 200, 224, 0.72]],
    [4, [150, 240, 214, 0.88]],
    [15, [255, 238, 150, 0.95]],
    [50, [255, 170, 90, 1]],
  ],
  snow: [
    [0.1, [136, 108, 226, 0.5]],
    [1, [180, 148, 250, 0.82]],
    [4, [220, 200, 255, 0.92]],
    [50, [255, 255, 255, 1]],
  ],
};

/** Blends between the stops by the logarithm of the rate, as rain spans a factor of hundreds. */
export function precipitationColor(kind: PrecipitationKind, mmPerHour: number): Rgba {
  const stops = PRECIPITATION_STOPS[kind];
  const last = stops[stops.length - 1]!;
  const above = stops.findIndex(([rate]) => mmPerHour < rate);
  if (above === 0) return stops[0]![1];
  if (above < 0) return last[1];
  const [lowRate, low] = stops[above - 1]!;
  const [highRate, high] = stops[above]!;
  const part = Math.log(mmPerHour / lowRate) / Math.log(highRate / lowRate);
  const mix = (i: 0 | 1 | 2 | 3) => low[i] + (high[i] - low[i]) * part;
  return [mix(0), mix(1), mix(2), mix(3)];
}
