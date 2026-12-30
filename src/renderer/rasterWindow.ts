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

/**
 * A rectangle of cells in a grid that covers the world. `x` counts on past the grid's width, so a
 * window that crosses ±180° is still one rectangle.
 */
export type RasterWindow = Readonly<{ x: number; y: number; width: number; height: number }>;

export function sameRasterWindow(a: RasterWindow, b: RasterWindow): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export function rasterWindowContains(outer: RasterWindow, inner: RasterWindow): boolean {
  return (
    outer.x <= inner.x &&
    outer.y <= inner.y &&
    outer.x + outer.width >= inner.x + inner.width &&
    outer.y + outer.height >= inner.y + inner.height
  );
}

type Cells = Uint8ClampedArray | Float32Array;

/**
 * Copies into `to` the cells its window shares with that of `from`, and returns the rectangles of
 * `to` left to fill in. Both arrays hold `channels` values per cell, row after row.
 */
export function carryOverRasterWindow<T extends Cells>(
  from: { window: RasterWindow; cells: T },
  to: { window: RasterWindow; cells: T },
  channels: number,
): RasterWindow[] {
  const a = from.window;
  const b = to.window;
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  if (left >= right || top >= bottom) {
    return [b];
  }
  for (let y = top; y < bottom; y++) {
    const start = ((y - a.y) * a.width + (left - a.x)) * channels;
    to.cells.set(
      from.cells.subarray(start, start + (right - left) * channels),
      ((y - b.y) * b.width + (left - b.x)) * channels,
    );
  }
  return [
    { x: b.x, y: b.y, width: b.width, height: top - b.y },
    { x: b.x, y: bottom, width: b.width, height: b.y + b.height - bottom },
    { x: b.x, y: top, width: left - b.x, height: bottom - top },
    { x: right, y: top, width: b.x + b.width - right, height: bottom - top },
  ].filter((rect) => rect.width > 0 && rect.height > 0);
}
