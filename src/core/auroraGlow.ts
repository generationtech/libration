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

/** The picture of an aurora forecast: a glow where the sky is dark enough to see one. */

import { WORLD_GRID_COLUMNS, WORLD_GRID_ROWS, type WorldGrid } from "./worldGrid";

export type AuroraGlow = {
  readonly widthPx: number;
  readonly heightPx: number;
  /** The whole world, by rows from the north pole, each from 180° W eastward. */
  readonly rgba: Uint8ClampedArray;
};

const PIXELS_PER_DEGREE = 3;
const WIDTH_PX = 360 * PIXELS_PER_DEGREE;
const HEIGHT_PX = 180 * PIXELS_PER_DEGREE;

const RADIANS = Math.PI / 180;

/** The Sun must be this far down before any aurora shows, and this far for all of it. */
const FIRST_DARK = Math.sin(-4 * RADIANS);
const FULLY_DARK = Math.sin(-12 * RADIANS);

/** The chance at which the glow is as bright as it gets. */
const BRIGHTEST_CHANCE = 60;
/** Below 1, so that a slight chance can still be seen. */
const BRIGHTNESS_EXPONENT = 0.7;

/** From a slight chance to a near certain one, like the lower and upper edge of a strong aurora. */
const COLORS: readonly { chance: number; rgb: readonly [number, number, number] }[] = [
  { chance: 0, rgb: [40, 225, 150] },
  { chance: 35, rgb: [110, 255, 165] },
  { chance: 65, rgb: [205, 160, 245] },
  { chance: 100, rgb: [255, 95, 190] },
];

export function auroraGlow(
  { values }: WorldGrid,
  sun: { readonly lonDeg: number; readonly latDeg: number },
): AuroraGlow {
  const rgba = new Uint8ClampedArray(WIDTH_PX * HEIGHT_PX * 4);
  const sinSunLat = Math.sin(sun.latDeg * RADIANS);
  const cosSunLat = Math.cos(sun.latDeg * RADIANS);
  const cosHourAngle = Float64Array.from({ length: WIDTH_PX }, (_, x) =>
    Math.cos((lonDegOf(x) - sun.lonDeg) * RADIANS),
  );
  const columnWeights = Array.from({ length: PIXELS_PER_DEGREE }, (_, i) =>
    splineWeights((i + 0.5) / PIXELS_PER_DEGREE),
  );
  const row = new Float64Array(WORLD_GRID_COLUMNS);

  for (let y = 0; y < HEIGHT_PX; y += 1) {
    const latDeg = 90 - (y + 0.5) / PIXELS_PER_DEGREE;
    if (!blendRows(values, 90 - latDeg, row)) continue;
    const sinPart = Math.sin(latDeg * RADIANS) * sinSunLat;
    const cosPart = Math.cos(latDeg * RADIANS) * cosSunLat;
    for (let x = 0; x < WIDTH_PX; x += 1) {
      const darkness = darknessAt(sinPart + cosPart * cosHourAngle[x]!);
      if (darkness === 0) continue;
      const column = Math.floor(x / PIXELS_PER_DEGREE);
      const weights = columnWeights[x % PIXELS_PER_DEGREE]!;
      let chance = 0;
      for (let i = 0; i < 4; i += 1) {
        chance += weights[i]! * row[(column + i - 1 + WORLD_GRID_COLUMNS) % WORLD_GRID_COLUMNS]!;
      }
      if (chance <= 0) continue;
      const at = (y * WIDTH_PX + x) * 4;
      writeColor(rgba, at, chance);
      rgba[at + 3] =
        255 * darkness * Math.min(1, (chance / BRIGHTEST_CHANCE) ** BRIGHTNESS_EXPONENT);
    }
  }
  return { widthPx: WIDTH_PX, heightPx: HEIGHT_PX, rgba };
}

function lonDegOf(x: number): number {
  return (x + 0.5) / PIXELS_PER_DEGREE - 180;
}

/** 0 where the Sun is up or only just set, to 1 where the sky is dark. */
function darknessAt(sinSunAltitude: number): number {
  const t = Math.min(1, Math.max(0, (FIRST_DARK - sinSunAltitude) / (FIRST_DARK - FULLY_DARK)));
  return t * t * (3 - 2 * t);
}

/**
 * How much the four numbers around a place count, by how far it is past the second. A cubic
 * B-spline: it also evens out the whole percents and whole degrees of the forecast.
 */
function splineWeights(t: number): readonly [number, number, number, number] {
  const u = 1 - t;
  return [
    (u * u * u) / 6,
    (3 * t * t * t - 6 * t * t + 4) / 6,
    (3 * u * u * u - 6 * u * u + 4) / 6,
    (t * t * t) / 6,
  ];
}

/** The numbers along a parallel, between the rows of the grid; false when they are all zero. */
function blendRows(values: Uint8Array, rowsFromPole: number, out: Float64Array): boolean {
  const base = Math.floor(rowsFromPole);
  const weights = splineWeights(rowsFromPole - base);
  out.fill(0);
  let isAnything = false;
  for (let i = 0; i < 4; i += 1) {
    const start =
      Math.min(WORLD_GRID_ROWS - 1, Math.max(0, base + i - 1)) * WORLD_GRID_COLUMNS;
    for (let column = 0; column < WORLD_GRID_COLUMNS; column += 1) {
      const value = values[start + column]!;
      if (value > 0) {
        out[column] = out[column]! + weights[i]! * value;
        isAnything = true;
      }
    }
  }
  return isAnything;
}

function writeColor(rgba: Uint8ClampedArray, at: number, chance: number): void {
  let i = 1;
  while (i < COLORS.length - 1 && chance > COLORS[i]!.chance) i += 1;
  const from = COLORS[i - 1]!;
  const to = COLORS[i]!;
  const t = Math.min(1, (chance - from.chance) / (to.chance - from.chance));
  for (let c = 0; c < 3; c += 1) {
    rgba[at + c] = from.rgb[c]! + t * (to.rgb[c]! - from.rgb[c]!);
  }
}
