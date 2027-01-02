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

/** A number for every place on Earth, such as how warm it is there, on a regular grid. */
export type NumberField = Readonly<{
  /** Columns, from 180° west eastward. The last is one step short of 180° east. */
  width: number;
  /** Rows, from the North Pole to the South Pole, both of them included. */
  height: number;
  /** A number is `step * value`. */
  step: number;
  values: Int16Array;
}>;

/** The number at a place, evenly between those of the grid around it. */
export function fieldValueAt(field: NumberField, lonDeg: number, latDeg: number): number {
  const { width, height, step, values } = field;
  const x = ((((lonDeg + 180) % 360) + 360) % 360) * (width / 360);
  const y = ((90 - Math.max(-90, Math.min(90, latDeg))) / 180) * (height - 1);
  const column = Math.floor(x) % width;
  const row = Math.min(height - 2, Math.floor(y));
  const right = (column + 1) % width;
  const across = x - Math.floor(x);
  const down = y - row;
  const top = row * width;
  const above = values[top + column]! * (1 - across) + values[top + right]! * across;
  const below =
    values[top + width + column]! * (1 - across) + values[top + width + right]! * across;
  return step * (above * (1 - down) + below * down);
}

/** The field some way from one time to another. Both must have the same grid and steps. */
export function mixFields(from: NumberField, to: NumberField, share: number): NumberField {
  if (share <= 0 || from === to) return from;
  if (share >= 1) return to;
  if (from.width !== to.width || from.height !== to.height || from.step !== to.step) {
    throw new Error("fields of different grids cannot be mixed");
  }
  const values = new Int16Array(from.values.length);
  for (let i = 0; i < values.length; i++) {
    values[i] = Math.round(from.values[i]! + (to.values[i]! - from.values[i]!) * share);
  }
  return { ...from, values };
}

/** Every `by`-th number of every `by`-th row: enough to answer a click. */
export function thinField(field: NumberField, by: number): NumberField {
  const width = field.width / by;
  const height = (field.height - 1) / by + 1;
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new Error("the grid cannot be thinned so");
  }
  const values = new Int16Array(width * height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      values[row * width + column] = field.values[row * by * field.width + column * by]!;
    }
  }
  return { ...field, width, height, values };
}
