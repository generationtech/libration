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

/** What moves over the Earth, and is shown by arrows that run with it. */

import { fieldValueAt, type NumberField } from "./numberField";
import type { Rgba } from "./precipitationColor";

export const KMH_PER_MS = 3.6;
export const MPH_PER_MS = 2.2369;

/** Eastward and northward, in meters per second, on the same grid. */
export type FlowField = Readonly<{ east: NumberField; north: NumberField }>;

/** Each a layer of its own. */
export const FLOW_KINDS = ["wind", "jetStream"] as const;
export type FlowKind = (typeof FLOW_KINDS)[number];

/** The colors by speed in meters per second, each up to the next. What is slower than the first is not drawn. */
export type FlowSteps = readonly Readonly<{ fromMs: number; color: Rgba }>[];

const WIND_COLORS: readonly Rgba[] = [
  [226, 238, 250, 1],
  [255, 246, 184, 1],
  [255, 214, 74, 1],
  [255, 155, 60, 1],
  [255, 92, 72, 1],
  [255, 88, 200, 1],
];

const windSteps = (...speedsKmh: readonly number[]): FlowSteps =>
  speedsKmh.map((kmh, i) => ({ fromMs: kmh / KMH_PER_MS, color: WIND_COLORS[i]! }));

export const FLOW_STEPS: Readonly<Record<FlowKind, FlowSteps>> = {
  wind: windSteps(4, 20, 40, 60, 80, 110),
  // Where there is less, it is not the jet stream.
  jetStream: windSteps(110, 150, 180, 220, 270, 330),
};

/** Its speed, and where it goes in degrees clockwise from north. */
export function flowAt(
  { east, north }: FlowField,
  lonDeg: number,
  latDeg: number,
): Readonly<{ speedMs: number; toDeg: number }> {
  const u = fieldValueAt(east, lonDeg, latDeg);
  const v = fieldValueAt(north, lonDeg, latDeg);
  return { speedMs: Math.hypot(u, v), toDeg: (Math.atan2(u, v) * 180) / Math.PI };
}
