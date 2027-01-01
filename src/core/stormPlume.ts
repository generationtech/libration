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
/** How likely each place is to have a storm pass near, counted from the runs of an ensemble, as a picture. */

import type { StormRunGroup } from "./stormRuns";

export type StormPlume = {
  readonly widthPx: number;
  readonly heightPx: number;
  /** The whole world, by rows from the north pole, each from 180° W eastward. */
  readonly rgba: Uint8ClampedArray;
};

/** A storm this near counts as having come. */
export const STORM_NEAR_KM = 120;

const CELLS_PER_DEGREE = 3;
const COLUMNS = 360 * CELLS_PER_DEGREE;
const ROWS = 180 * CELLS_PER_DEGREE;
const RADIANS = Math.PI / 180;
const NEAR_DEG = STORM_NEAR_KM / 111.2;
/** Between the places along a run at which it is looked at. */
const STEP_DEG = 0.4;

/** From a slight chance to a near certain one: one hue, lighter and stronger. */
const COLORS: readonly { chance: number; rgba: readonly [number, number, number, number] }[] = [
  { chance: 0.01, rgba: [104, 72, 214, 0] },
  { chance: 0.06, rgba: [118, 80, 226, 58] },
  { chance: 0.3, rgba: [158, 102, 246, 110] },
  { chance: 0.65, rgba: [206, 142, 255, 138] },
  { chance: 1, rgba: [246, 214, 255, 152] },
];

/** By rows from the north pole, each from 180° W eastward, 0 to 1. */
export function strikeChances(groups: readonly StormRunGroup[], runCount: number): Float32Array {
  const chances = new Float32Array(COLUMNS * ROWS);
  const counts = new Uint16Array(COLUMNS * ROWS);
  const countedBy = new Uint16Array(COLUMNS * ROWS);
  for (const { runs } of groups) {
    counts.fill(0);
    countedBy.fill(0);
    runs.forEach((run, r) => {
      run.forEach((to, i) => {
        const from = run[Math.max(0, i - 1)]!;
        const steps = Math.max(
          1,
          Math.ceil(Math.hypot(to.lonDeg - from.lonDeg, to.latDeg - from.latDeg) / STEP_DEG),
        );
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          countNear(
            from.lonDeg + (to.lonDeg - from.lonDeg) * t,
            from.latDeg + (to.latDeg - from.latDeg) * t,
            (cell) => {
              if (countedBy[cell] !== r + 1) {
                countedBy[cell] = r + 1;
                counts[cell]!++;
              }
            },
          );
        }
      });
    });
    for (let cell = 0; cell < counts.length; cell++) {
      if (counts[cell]! > 0) {
        // That of any of the storms to come.
        chances[cell] = 1 - (1 - chances[cell]!) * (1 - counts[cell]! / runCount);
      }
    }
  }
  return chances;
}

/** Null when no run has a storm. */
export function stormPlume(groups: readonly StormRunGroup[], runCount: number): StormPlume | null {
  if (groups.length === 0 || runCount <= 0) return null;
  const chances = soften(soften(strikeChances(groups, runCount)));
  const rgba = new Uint8ClampedArray(COLUMNS * ROWS * 4);
  chances.forEach((chance, cell) => {
    if (chance > COLORS[0]!.chance) writeColor(rgba, cell * 4, chance);
  });
  return { widthPx: COLUMNS, heightPx: ROWS, rgba };
}

/** The cell that a place is in. */
export function plumeCell(lonDeg: number, latDeg: number): number {
  const column = Math.floor((lonDeg + 180) * CELLS_PER_DEGREE);
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor((90 - latDeg) * CELLS_PER_DEGREE)));
  return row * COLUMNS + (((column % COLUMNS) + COLUMNS) % COLUMNS);
}

function countNear(lonDeg: number, latDeg: number, count: (cell: number) => void): void {
  const firstRow = Math.max(0, Math.ceil((90 - latDeg - NEAR_DEG) * CELLS_PER_DEGREE - 0.5));
  const lastRow = Math.min(
    ROWS - 1,
    Math.floor((90 - latDeg + NEAR_DEG) * CELLS_PER_DEGREE - 0.5),
  );
  for (let row = firstRow; row <= lastRow; row++) {
    const rowLatDeg = 90 - (row + 0.5) / CELLS_PER_DEGREE;
    const halfDeg =
      Math.sqrt(Math.max(0, NEAR_DEG ** 2 - (rowLatDeg - latDeg) ** 2)) /
      Math.max(0.2, Math.cos(rowLatDeg * RADIANS));
    const first = Math.ceil((lonDeg + 180 - halfDeg) * CELLS_PER_DEGREE - 0.5);
    const last = Math.floor((lonDeg + 180 + halfDeg) * CELLS_PER_DEGREE - 0.5);
    for (let column = first; column <= last; column++) {
      count(row * COLUMNS + (((column % COLUMNS) + COLUMNS) % COLUMNS));
    }
  }
}

/** Evens out the steps that a count of 51 runs makes. */
function soften(values: Float32Array): Float32Array {
  const across = new Float32Array(values.length);
  const both = new Float32Array(values.length);
  for (let row = 0; row < ROWS; row++) {
    const start = row * COLUMNS;
    for (let column = 0; column < COLUMNS; column++) {
      across[start + column] =
        (values[start + ((column + COLUMNS - 1) % COLUMNS)]! +
          2 * values[start + column]! +
          values[start + ((column + 1) % COLUMNS)]!) /
        4;
    }
  }
  for (let row = 0; row < ROWS; row++) {
    const above = Math.max(0, row - 1) * COLUMNS;
    const below = Math.min(ROWS - 1, row + 1) * COLUMNS;
    const start = row * COLUMNS;
    for (let column = 0; column < COLUMNS; column++) {
      both[start + column] =
        (across[above + column]! + 2 * across[start + column]! + across[below + column]!) / 4;
    }
  }
  return both;
}

function writeColor(rgba: Uint8ClampedArray, at: number, chance: number): void {
  let i = 1;
  while (i < COLORS.length - 1 && chance > COLORS[i]!.chance) i++;
  const from = COLORS[i - 1]!;
  const to = COLORS[i]!;
  const t = Math.min(1, (chance - from.chance) / (to.chance - from.chance));
  for (let c = 0; c < 4; c++) {
    rgba[at + c] = from.rgba[c]! + t * (to.rgba[c]! - from.rgba[c]!);
  }
}
