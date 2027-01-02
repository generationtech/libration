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

/** Lines along which a grid of numbers has the same number, as on a weather map. */

import type { SmoothGrid } from "./smoothGrid";

/** Where a line enters a cell and leaves it: the top, right, bottom, or left side of it. */
type Side = 0 | 1 | 2 | 3;

/**
 * By which corners are at or above the level: top left 1, top right 2, bottom right 4, bottom left 8.
 * The higher side is always to the right of the way, so that the parts join head to tail.
 */
const CROSSINGS: readonly (readonly (readonly [Side, Side])[])[] = [
  [],
  [[0, 3]],
  [[1, 0]],
  [[1, 3]],
  [[2, 1]],
  [],
  [[2, 0]],
  [[2, 3]],
  [[3, 2]],
  [[0, 2]],
  [],
  [[1, 2]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0]],
  [],
];
/** Two opposite corners above: the middle of the cell tells whether they are joined. */
const SADDLES: Readonly<Record<5 | 10, Record<"joined" | "apart", readonly (readonly [Side, Side])[]>>> = {
  5: { joined: [[0, 1], [2, 3]], apart: [[0, 3], [2, 1]] },
  10: { joined: [[3, 0], [1, 2]], apart: [[1, 0], [3, 2]] },
};

/**
 * Each line as longitudes and latitudes in pairs, in degrees. A line that crosses 180° goes on past
 * it, and one all around the globe ends 360° from where it starts. A loop ends at its first point.
 */
export function gridContours(grid: SmoothGrid, level: number): Float32Array[] {
  const { width, height, values } = grid;
  // The sides of all cells are numbered: twice the place for the one going east from it, and one
  // more for the one going south.
  const next = new Map<number, number>();
  for (let row = 0; row < height - 1; row++) {
    const top = row * width;
    for (let column = 0; column < width; column++) {
      const right = column + 1 === width ? 0 : column + 1;
      const a = values[top + column]!;
      const b = values[top + right]!;
      const c = values[top + width + right]!;
      const d = values[top + width + column]!;
      const corners =
        (a >= level ? 1 : 0) + (b >= level ? 2 : 0) + (c >= level ? 4 : 0) + (d >= level ? 8 : 0);
      if (corners === 0 || corners === 15) continue;
      const crossings =
        corners === 5 || corners === 10
          ? SADDLES[corners][(a + b + c + d) / 4 >= level ? "joined" : "apart"]
          : CROSSINGS[corners]!;
      const sides = [
        2 * (top + column),
        2 * (top + right) + 1,
        2 * (top + width + column),
        2 * (top + column) + 1,
      ];
      for (const [from, to] of crossings) next.set(sides[from]!, sides[to]!);
    }
  }

  const pointAt = (side: number): readonly [number, number] => {
    const place = side >> 1;
    const row = Math.floor(place / width);
    const column = place % width;
    const isSouth = (side & 1) === 1;
    const to = isSouth ? place + width : row * width + ((column + 1) % width);
    const from = values[place]!;
    const along = (level - from) / (values[to]! - from);
    return isSouth ? [column, row + along] : [column + along, row];
  };

  const lines: Float32Array[] = [];
  const follow = (start: number): void => {
    const points: number[] = [];
    let lastX: number | null = null;
    for (let side: number | undefined = start; side !== undefined; ) {
      const [column, row] = pointAt(side);
      const x: number =
        lastX === null ? column : column + width * Math.round((lastX - column) / width);
      points.push((x * 360) / width - 180, 90 - (row * 180) / (height - 1));
      lastX = x;
      const to = next.get(side);
      next.delete(side);
      side = to;
    }
    lines.push(Float32Array.from(points));
  };
  // Lines that start at a pole first; what is left are loops.
  const entered = new Set(next.values());
  for (const side of [...next.keys()]) if (!entered.has(side)) follow(side);
  for (const side of [...next.keys()]) if (next.has(side)) follow(side);
  return lines;
}
