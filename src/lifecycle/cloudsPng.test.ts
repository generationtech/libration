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

import { encode } from "fast-png";
import { describe, expect, it } from "vitest";

import { decodeCloudsPngRgba } from "./cloudsPng";

const pixels = (png: Uint8Array): number[] => [...(decodeCloudsPngRgba(png)?.rgba ?? [])];

describe("decodeCloudsPngRgba with a palette", () => {
  it("takes each pixel's colour and clearness from the palette", () => {
    const png = encode({
      width: 2,
      height: 1,
      data: new Uint8Array([1, 0]),
      depth: 8,
      channels: 1,
      palette: [
        [0, 0, 0, 0],
        [90, 90, 90, 255],
      ],
    });
    expect(pixels(png)).toEqual([90, 90, 90, 255, 0, 0, 0, 0]);
    expect(decodeCloudsPngRgba(png)?.opaqueRatio).toBe(0.5);
  });

  it("unpacks pixels that share a byte, and starts each row on a new one", () => {
    const png = encode({
      width: 3,
      height: 2,
      data: new Uint8Array([0b01_10_00_00, 0b10_00_01_00]),
      depth: 2,
      channels: 1,
      palette: [
        [0, 0, 0],
        [100, 100, 100],
        [200, 200, 200],
      ],
    });
    const reds = pixels(png).filter((_, i) => i % 4 === 0);
    expect(reds).toEqual([100, 200, 0, 200, 0, 100]);
    expect(decodeCloudsPngRgba(png)?.opaqueRatio).toBe(1);
  });
});
