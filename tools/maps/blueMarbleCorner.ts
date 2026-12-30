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

/** Where NASA's Blue Marble month images are damaged at the ±180° edge of the Arctic Ocean. */

import type { EdgeGap } from "./jpegTopPatch.ts";

/** The images the wedge was measured on. */
const SOURCE_WIDTH = 5400;
const SOURCE_ROWS = 96;

/** `[first row the entry no longer covers, pixels]`, with a margin around the measured wedge. */
const RIGHT_GAP = [
  [1, 700],
  [2, 160],
  [3, 110],
  [4, 90],
  [5, 75],
  [6, 66],
  [7, 50],
  [8, 30],
  [14, 24],
  [40, 12],
  [SOURCE_ROWS, 8],
] as const;
const LEFT_GAP = [
  [8, 10],
  [16, 5],
  [64, 3],
  [SOURCE_ROWS, 2],
] as const;

function gapFor(table: readonly (readonly [number, number])[], row: number): number {
  return table.find(([end]) => row < end)![1];
}

/** Rows at the top of an image of this width that have a gap. */
export function blueMarbleCornerRows(width: number): number {
  return Math.ceil((SOURCE_ROWS * width) / SOURCE_WIDTH);
}

export function blueMarbleCornerGap(y: number, width: number): EdgeGap {
  const scale = SOURCE_WIDTH / width;
  const sourceRow = Math.floor(y * scale);
  return {
    left: Math.ceil(gapFor(LEFT_GAP, sourceRow) / scale),
    right: Math.ceil(gapFor(RIGHT_GAP, sourceRow) / scale),
  };
}
