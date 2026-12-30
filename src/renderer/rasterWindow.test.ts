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
import { carryOverRasterWindow, type RasterWindow } from "./rasterWindow";

const at = (x: number, y: number) => y * 100 + x;

function filled(window: RasterWindow): Float32Array {
  const cells = new Float32Array(window.width * window.height);
  fill(cells, window, window);
  return cells;
}

function fill(cells: Float32Array, window: RasterWindow, rect: RasterWindow): void {
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      cells[(y - window.y) * window.width + (x - window.x)] = at(x, y);
    }
  }
}

describe("carryOverRasterWindow", () => {
  const from = { x: 10, y: 10, width: 8, height: 6 };

  it.each<[string, RasterWindow]>([
    ["right", { x: 13, y: 10, width: 8, height: 6 }],
    ["left and up", { x: 7, y: 8, width: 8, height: 6 }],
    ["down", { x: 10, y: 14, width: 8, height: 6 }],
    ["to a larger window around it", { x: 8, y: 7, width: 14, height: 12 }],
    ["to a smaller window inside it", { x: 12, y: 11, width: 3, height: 2 }],
    ["clear of it", { x: 40, y: 40, width: 8, height: 6 }],
  ])("a move %s leaves each cell either copied or listed, never both", (_name, window) => {
    const cells = new Float32Array(window.width * window.height).fill(NaN);
    const rects = carryOverRasterWindow({ window: from, cells: filled(from) }, { window, cells }, 1);
    const copied = cells.filter((value) => !Number.isNaN(value)).length;
    const listed = rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);
    expect(copied + listed).toBe(cells.length);
    for (const rect of rects) {
      fill(cells, window, rect);
    }
    expect(cells).toEqual(filled(window));
  });
});
