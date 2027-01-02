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
/** Colors that run from one into the next along a scale of numbers. */

import type { Rgba } from "./precipitationColor";

export type ColorStop = readonly [value: number, color: Rgba];

/** Before the first and after the last it stays as it is there. */
export function colorBetween(stops: readonly ColorStop[], value: number): Rgba {
  const above = stops.findIndex(([at]) => value < at);
  if (above === 0) return stops[0]![1];
  if (above < 0) return stops[stops.length - 1]![1];
  const [lowAt, low] = stops[above - 1]!;
  const [highAt, high] = stops[above]!;
  const part = (value - lowAt) / (highAt - lowAt);
  const mix = (i: 0 | 1 | 2 | 3) => low[i] + (high[i] - low[i]) * part;
  return [mix(0), mix(1), mix(2), mix(3)];
}
