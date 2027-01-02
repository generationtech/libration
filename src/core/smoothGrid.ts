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

/** A field of numbers evened out, for drawing what is large in it: its lines and its peaks. */

import type { NumberField } from "./numberField";

/** Places as in {@link NumberField}. */
export type SmoothGrid = Readonly<{
  width: number;
  height: number;
  values: Float32Array;
}>;

/** Near the poles a step east is short. Wider than this many degrees it is not worth the work. */
const MOST_DEG_EAST = 30;
/** Two rounds of plain means are close to a bell curve. */
const ROUNDS = 2;

/**
 * Every `by`-th number, each the mean of those around it. `radiusDeg` is how far one round of
 * evening out reaches, about the same on the ground everywhere.
 */
export function smoothGrid(field: NumberField, radiusDeg: number, by: number): SmoothGrid {
  const { width, height, step } = field;
  if (width % by !== 0 || (height - 1) % by !== 0) throw new Error("the grid cannot be thinned so");
  let values = Float32Array.from(field.values, (value) => value * step);
  const rowsReached = Math.round((radiusDeg * (height - 1)) / 180);
  for (let round = 0; round < ROUNDS; round++) {
    values = meanAlongRows(values, width, height, (row) => {
      const cosine = Math.cos((90 - (row * 180) / (height - 1)) * (Math.PI / 180));
      const eastDeg = Math.min(MOST_DEG_EAST, radiusDeg / Math.max(cosine, 1e-6));
      return Math.round((eastDeg * width) / 360);
    });
    values = meanAlongColumns(values, width, height, rowsReached);
  }
  const thin = new Float32Array((width / by) * ((height - 1) / by + 1));
  let i = 0;
  for (let row = 0; row < height; row += by) {
    for (let column = 0; column < width; column += by) thin[i++] = values[row * width + column]!;
  }
  return { width: width / by, height: (height - 1) / by + 1, values: thin };
}

/** Round the globe. */
function meanAlongRows(
  values: Float32Array,
  width: number,
  height: number,
  reachOf: (row: number) => number,
): Float32Array<ArrayBuffer> {
  const means = new Float32Array(values.length);
  for (let row = 0; row < height; row++) {
    const reach = reachOf(row);
    const at = (column: number) => values[row * width + ((column + width) % width)]!;
    let sum = 0;
    for (let column = -reach; column <= reach; column++) sum += at(column);
    for (let column = 0; column < width; column++) {
      means[row * width + column] = sum / (2 * reach + 1);
      sum += at(column + reach + 1) - at(column - reach);
    }
  }
  return means;
}

/** Up to the poles, with fewer numbers there. */
function meanAlongColumns(
  values: Float32Array,
  width: number,
  height: number,
  reach: number,
): Float32Array<ArrayBuffer> {
  const means = new Float32Array(values.length);
  const sums = new Float64Array(width);
  let count = 0;
  const add = (row: number, sign: 1 | -1): void => {
    if (row < 0 || row >= height) return;
    count += sign;
    for (let column = 0; column < width; column++) {
      sums[column] = sums[column]! + sign * values[row * width + column]!;
    }
  };
  for (let row = 0; row < reach; row++) add(row, 1);
  for (let row = 0; row < height; row++) {
    add(row + reach, 1);
    add(row - reach - 1, -1);
    for (let column = 0; column < width; column++) {
      means[row * width + column] = sums[column]! / count;
    }
  }
  return means;
}
