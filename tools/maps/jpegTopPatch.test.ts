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

import jpeg from "jpeg-js";
import { describe, expect, it } from "vitest";
import { patchJpegTop } from "./jpegTopPatch.ts";

const WIDTH = 160;
const HEIGHT = 64;
const GAP_ROWS = 24;
const gapAt = (y: number) => ({ left: 3, right: y < 4 ? 40 : 10 });

function inGap(x: number, y: number): boolean {
  if (y >= GAP_ROWS) return false;
  const { left, right } = gapAt(y);
  return x < left || x >= WIDTH - right;
}

/** Dark, slightly textured ocean, with a pale patch where `inGap` says so. */
function damagedImage(quality: number): Buffer {
  const data = Buffer.alloc(WIDTH * HEIGHT * 4, 255);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const texture = (x * 7 + y * 13) % 11;
      const pixel = inGap(x, y) ? [235, 240, 245] : [10 + texture, 30 + texture, 70 + texture];
      data.set(pixel, (y * WIDTH + x) * 4);
    }
  }
  return jpeg.encode({ data, width: WIDTH, height: HEIGHT }, quality).data;
}

describe("patchJpegTop", () => {
  it.each([60, 75, 90, 95])("fills the gap and leaves the rest alone (quality %i)", (quality) => {
    const before = damagedImage(quality);
    const patch = patchJpegTop(before, GAP_ROWS, gapAt);
    expect(patch.largestChange).toBeGreaterThan(100);

    const a = jpeg.decode(before).data;
    const b = jpeg.decode(patch.jpeg).data;
    let brightestInGap = 0;
    for (let y = 0; y < GAP_ROWS; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        if (inGap(x, y)) brightestInGap = Math.max(brightestInGap, b[(y * WIDTH + x) * 4]!);
      }
    }
    expect(brightestInGap).toBeLessThan(80);

    const belowGap = GAP_ROWS * WIDTH * 4;
    expect(Buffer.compare(a.subarray(belowGap), b.subarray(belowGap))).toBe(0);
    // Blocks beside the gap that hold no filled pixel: columns 1–14 of the first block row.
    for (let y = 0; y < 8; y += 1) {
      const row = y * WIDTH * 4;
      const from = row + 8 * 4;
      const to = row + 120 * 4;
      expect(Buffer.compare(a.subarray(from, to), b.subarray(from, to))).toBe(0);
    }
  });

  it("copies the data after the patched rows byte for byte", () => {
    const before = damagedImage(90);
    const after = patchJpegTop(before, GAP_ROWS, gapAt).jpeg;
    const tail = 500;
    expect(Buffer.compare(before.subarray(-tail), after.subarray(-tail))).toBe(0);
  });

  it("reports little change when the gap is already filled", () => {
    const once = patchJpegTop(damagedImage(90), GAP_ROWS, gapAt).jpeg;
    expect(patchJpegTop(once, GAP_ROWS, gapAt).largestChange).toBeLessThan(20);
  });
});
