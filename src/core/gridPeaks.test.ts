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

import { describe, expect, it } from "vitest";
import { gridPeaks } from "./gridPeaks";

/** One row between two others that are lower. */
const ridge = (heights: readonly number[], floor = 0) => ({
  width: heights.length,
  height: 3,
  values: Float32Array.from([
    ...heights.map(() => floor),
    ...heights,
    ...heights.map(() => floor),
  ]),
});

describe("the peaks of a grid", () => {
  it("are those that stand out far enough, the small bump beside one left out", () => {
    const grid = ridge([0, 10, 8, 9, 0, 0, 6, 0]);
    expect(gridPeaks(grid, 1, 4).map(({ value }) => value).sort()).toEqual([10, 6].sort());
    expect(gridPeaks(grid, 1, 1)).toHaveLength(3);
    expect(gridPeaks(grid, 1, 11)).toEqual([]);
  });

  it("tell where they are", () => {
    expect(gridPeaks(ridge([0, 0, 5, 0]), 1, 2)).toEqual([{ lonDeg: 0, latDeg: 0, value: 5 }]);
  });

  it("are one where two sides meet at 180°", () => {
    expect(gridPeaks(ridge([7, 0, 0, 0, 7]), 1, 2)).toHaveLength(1);
  });

  it("are hollows when asked for", () => {
    const peaks = gridPeaks(ridge([9, 3, 9, 1, 9], 9), -1, 4);
    expect(peaks.map(({ value }) => value).sort()).toEqual([1, 3]);
  });

  it("are none where all is level", () => {
    expect(gridPeaks(ridge([4, 4, 4], 4), 1, 1)).toEqual([]);
  });
});
