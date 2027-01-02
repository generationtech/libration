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

/** How the air moves: near the ground, and where the jet stream is. */

import { directionWord } from "./directionWord";
import { fieldValueAt, type NumberField } from "./numberField";
import type { Rgba } from "./precipitationColor";

export const KMH_PER_MS = 3.6;
export const MPH_PER_MS = 2.2369;

/** Eastward and northward, in meters per second, on the same grid. */
export type WindField = Readonly<{ east: NumberField; north: NumberField }>;

export const WIND_KINDS = ["wind", "jetStream"] as const;
export type WindKind = (typeof WIND_KINDS)[number];

/** The colors by speed in meters per second, each up to the next. Slower wind than the first is not drawn. */
export type WindSteps = readonly Readonly<{ fromMs: number; color: Rgba }>[];

const COLORS: readonly Rgba[] = [
  [226, 238, 250, 1],
  [255, 246, 184, 1],
  [255, 214, 74, 1],
  [255, 155, 60, 1],
  [255, 92, 72, 1],
  [255, 88, 200, 1],
];

const stepsFromKmh = (...speeds: readonly number[]): WindSteps =>
  speeds.map((kmh, i) => ({ fromMs: kmh / KMH_PER_MS, color: COLORS[i]! }));

export const WIND_STEPS: Readonly<Record<WindKind, WindSteps>> = {
  wind: stepsFromKmh(4, 20, 40, 60, 80, 110),
  // Where there is less, it is not the jet stream.
  jetStream: stepsFromKmh(110, 150, 180, 220, 270, 330),
};

/** Slower than this it has no direction worth telling. */
const CALM_MS = 0.5;

/** Its speed, and where it comes from in degrees clockwise from north. */
export function windAt(
  { east, north }: WindField,
  lonDeg: number,
  latDeg: number,
): Readonly<{ speedMs: number; fromDeg: number }> {
  const u = fieldValueAt(east, lonDeg, latDeg);
  const v = fieldValueAt(north, lonDeg, latDeg);
  return { speedMs: Math.hypot(u, v), fromDeg: (Math.atan2(-u, -v) * 180) / Math.PI };
}

const speedText = (speedMs: number): string =>
  `${Math.round(speedMs * KMH_PER_MS)} km/h (${Math.round(speedMs * MPH_PER_MS)} mph)`;

export function windText(
  kind: WindKind,
  field: WindField,
  gust: NumberField | null,
  lonDeg: number,
  latDeg: number,
): string {
  const { speedMs, fromDeg } = windAt(field, lonDeg, latDeg);
  const name = kind === "wind" ? "Wind" : "Wind 10 km up";
  const wind =
    speedMs < CALM_MS
      ? `${name}: almost none`
      : `${name} ${speedText(speedMs)} from the ${directionWord(fromDeg)}`;
  const gustMs = gust === null ? 0 : fieldValueAt(gust, lonDeg, latDeg);
  return gustMs > speedMs ? `${wind}, gusts of ${speedText(gustMs)}` : wind;
}
