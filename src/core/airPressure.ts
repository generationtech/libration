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

/** The pressure of the air at sea level: lines of equal pressure, highs, and lows. */

import type { MapLine } from "./mapLine";

/** From one line to the next, as on most weather maps. */
export const ISOBAR_STEP_HPA = 4;
/** Every line that is a multiple of this is drawn stronger. */
export const STRONG_ISOBAR_STEP_HPA = 20;

export type Isobar = Readonly<{ hPa: number; lines: readonly MapLine[] }>;

/** The middle of an area of high or low pressure. */
export type PressureCenter = Readonly<{
  kind: "high" | "low";
  lonDeg: number;
  latDeg: number;
  hPa: number;
}>;

const INCHES_OF_MERCURY = 0.0295299830714;

export function airPressureText(hPa: number): string {
  return `Air pressure ${Math.round(hPa)} hPa (${(hPa * INCHES_OF_MERCURY).toFixed(2)} inHg)`;
}
