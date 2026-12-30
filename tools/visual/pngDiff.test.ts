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

import { decode, encode } from "fast-png";
import { describe, expect, it } from "vitest";
import { diffPng } from "./pngDiff";

function solid(width: number, height: number, rgba: [number, number, number, number]): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set(rgba, i * 4);
  return data;
}

function png(width: number, height: number, data: Uint8Array): Uint8Array {
  return encode({ width, height, data, channels: 4, depth: 8 });
}

describe("diffPng", () => {
  it("reports identical images with no diff image", () => {
    const a = png(4, 3, solid(4, 3, [10, 20, 30, 255]));
    const result = diffPng(a, a);
    expect(result.comparable).toBe(true);
    expect(result.differingPixels).toBe(0);
    expect(result.differingFraction).toBe(0);
    expect(result.maxChannelDelta).toBe(0);
    expect(result.bounds).toBeNull();
    expect(result.diffPng).toBeNull();
  });

  it("counts differing pixels, bounds them, and marks them in the diff image", () => {
    const base = solid(4, 3, [10, 20, 30, 255]);
    const other = base.slice();
    // Pixels (1,1) and (2,2).
    other[(1 * 4 + 1) * 4] = 110;
    other[(2 * 4 + 2) * 4 + 2] = 31;
    const result = diffPng(png(4, 3, base), png(4, 3, other));
    expect(result.differingPixels).toBe(2);
    expect(result.differingFraction).toBeCloseTo(2 / 12);
    expect(result.maxChannelDelta).toBe(100);
    expect(result.bounds).toEqual({ x: 1, y: 1, width: 2, height: 2 });

    const diff = decode(result.diffPng as Uint8Array);
    const at = (x: number, y: number): number[] => Array.from(diff.data.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4));
    expect(at(1, 1)).toEqual([255, 0, 255, 255]);
    expect(at(2, 2)).toEqual([255, 0, 255, 255]);
    expect(at(0, 0)[0]).toBe(at(0, 0)[1]);
    expect(at(0, 0)).not.toEqual([255, 0, 255, 255]);
  });

  it("ignores differences within tolerance but still reports the largest delta", () => {
    const base = solid(2, 2, [100, 100, 100, 255]);
    const other = base.slice();
    other[0] = 102;
    const result = diffPng(png(2, 2, base), png(2, 2, other), 2);
    expect(result.differingPixels).toBe(0);
    expect(result.maxChannelDelta).toBe(2);
    expect(result.diffPng).toBeNull();
    expect(diffPng(png(2, 2, base), png(2, 2, other), 1).differingPixels).toBe(1);
  });

  it("refuses to compare images of different size", () => {
    const result = diffPng(png(2, 2, solid(2, 2, [0, 0, 0, 255])), png(3, 2, solid(3, 2, [0, 0, 0, 255])));
    expect(result.comparable).toBe(false);
    expect(result.width).toBe(2);
    expect(result.otherWidth).toBe(3);
    expect(result.diffPng).toBeNull();
  });
});
