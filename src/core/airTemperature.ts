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

/** The color of the air near the ground by how warm it is, and its number in words. */

import { colorBetween, type ColorStop } from "./colorStops";
import type { Rgba } from "./precipitationColor";

/** Palest where water freezes. Darker both ways from there: violet when cold, red when hot. */
export const AIR_TEMPERATURE_STOPS: readonly ColorStop[] = [
  [-50, [58, 20, 92, 1]],
  [-35, [62, 52, 168, 1]],
  [-20, [52, 110, 214, 1]],
  [-10, [104, 172, 238, 1]],
  [0, [226, 240, 246, 1]],
  [10, [250, 222, 140, 1]],
  [20, [246, 168, 66, 1]],
  [30, [222, 84, 40, 1]],
  [40, [150, 20, 44, 1]],
  [50, [84, 6, 40, 1]],
];

export const airTemperatureColor = (celsius: number): Rgba =>
  colorBetween(AIR_TEMPERATURE_STOPS, celsius);

export function airTemperatureText(celsius: number): string {
  return `Air ${wholeDegrees(celsius)} °C (${wholeDegrees(celsius * 1.8 + 32)} °F)`;
}

/** With a proper minus sign, and never "−0". */
function wholeDegrees(degrees: number): string {
  const whole = Math.round(degrees);
  return whole < 0 ? `−${-whole}` : String(Math.abs(whole));
}
