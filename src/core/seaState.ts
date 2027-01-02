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
/** The waves and the currents of the sea: their colors, and what they are like at a place in words. */

import { colorBetween, type ColorStop } from "./colorStops";
import { directionWord } from "./directionWord";
import { flowAt, KMH_PER_MS, MPH_PER_MS, type FlowField } from "./flow";
import { GAP, knownValueAt, type NumberField } from "./numberField";
import type { Rgba } from "./precipitationColor";

const FEET_PER_METER = 3.2808;
const DEG = Math.PI / 180;

/** By the height in meters. Dark where the sea is calm, so that storms stand out. */
export const WAVE_HEIGHT_STOPS: readonly ColorStop[] = [
  [0, [14, 44, 84, 1]],
  [1, [24, 92, 140, 1]],
  [2, [36, 150, 160, 1]],
  [3.5, [110, 200, 140, 1]],
  [5, [240, 220, 110, 1]],
  [7, [245, 140, 60, 1]],
  [9, [215, 50, 70, 1]],
  [12, [140, 20, 110, 1]],
];

export const waveHeightColor = (meters: number): Rgba => colorBetween(WAVE_HEIGHT_STOPS, meters);

/** Both have gaps on land and under ice. */
export type Waves = Readonly<{
  /** In meters, from trough to crest: the mean of the highest third, which is about what one sees. */
  height: NumberField;
  /** In seconds from one to the next. Null where it was not asked for. */
  period: NumberField | null;
}>;

/** Where waves run to, as long as they are high. `from` is where they come from, in degrees. */
export function waveFlowOf(height: NumberField, from: NumberField): FlowField {
  const { width, step, values } = height;
  const east = new Int16Array(values.length);
  const north = new Int16Array(values.length);
  for (let i = 0; i < values.length; i++) {
    if (values[i] === GAP || from.values[i] === GAP) continue;
    const towards = (from.values[i]! * from.step + 180) * DEG;
    east[i] = Math.round(values[i]! * Math.sin(towards));
    north[i] = Math.round(values[i]! * Math.cos(towards));
  }
  const grid = { width, height: height.height, step };
  return { east: { ...grid, values: east }, north: { ...grid, values: north } };
}

/** Null where there are none to tell of, as on land. */
export function wavesText(
  { height, period }: Waves,
  flow: FlowField,
  lonDeg: number,
  latDeg: number,
): string | null {
  const meters = knownValueAt(height, lonDeg, latDeg);
  if (meters === null) return null;
  if (meters < 0.1) return "Almost no waves";
  const { toDeg } = flowAt(flow, lonDeg, latDeg);
  const size = `${meters.toFixed(1)} m (${Math.round(meters * FEET_PER_METER)} ft)`;
  const seconds = period && knownValueAt(period, lonDeg, latDeg);
  const apart = seconds === null ? "" : `, ${Math.round(seconds)} s apart`;
  return `Waves ${size} high from the ${directionWord(toDeg + 180)}${apart}`;
}

/** Slower than this it has no direction worth telling. */
const STILL_MS = 0.05;

/** Null on land, where nothing flows at all. */
export function seaCurrentText(flow: FlowField, lonDeg: number, latDeg: number): string | null {
  const { speedMs, toDeg } = flowAt(flow, lonDeg, latDeg);
  if (speedMs === 0) return null;
  if (speedMs < STILL_MS) return "Sea current: almost none";
  const speed = `${(speedMs * KMH_PER_MS).toFixed(1)} km/h (${(speedMs * MPH_PER_MS).toFixed(1)} mph)`;
  // A current goes by where it flows to, unlike wind and waves.
  return `Sea current ${speed} toward the ${directionWord(toDeg)}`;
}
