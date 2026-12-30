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
import type { RasterDetail } from "../core/rasterDetail";
import type { EmissiveRasterSampleBuffer } from "./emissiveIlluminationRaster";
import { emissiveRadianceWindow01, type EmissiveDetailTiles } from "./emissiveRadianceWindow";

function rasterOf(width: number, height: number, gray: (x: number, y: number) => number): EmissiveRasterSampleBuffer {
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let i = 0; i < width * height; i++) {
    rgba.fill(gray(i % width, Math.floor(i / width)), i * 4, i * 4 + 3);
  }
  return { width, height, rgba };
}

const DETAIL: RasterDetail = {
  srcPattern: "/{column}-{row}",
  columns: 4,
  rows: 2,
  tilePx: 8,
  marginPx: 0,
};

const speckled = rasterOf(16, 8, (x, y) => ((x * 7 + y * 13) % 11) * 23);
const base = {
  raster: speckled,
  detailTiles: null,
  driverExponent: 1,
  worldWidthPx: 24,
  worldHeightPx: 12,
  previous: null,
};
const wholeWorld = { x: 0, y: 0, width: 24, height: 12 };

describe("emissiveRadianceWindow01", () => {
  it("keeps an even field even", () => {
    const { cells } = emissiveRadianceWindow01({
      ...base,
      raster: rasterOf(16, 8, () => 255),
      window: wholeWorld,
    });
    for (const value of cells) {
      expect(value).toBeCloseTo(1, 6);
    }
  });

  it("gives a cell the same value whichever window it is in, across ±180° too", () => {
    const { cells: all } = emissiveRadianceWindow01({ ...base, window: wholeWorld });
    const window = { x: 20, y: 3, width: 9, height: 5 };
    const { cells } = emissiveRadianceWindow01({ ...base, window });
    for (let j = 0; j < window.height; j++) {
      for (let i = 0; i < window.width; i++) {
        expect(cells[j * window.width + i]).toBe(all[(window.y + j) * 24 + ((window.x + i) % 24)]);
      }
    }
  });

  it("copies what it already has when the window moves, to the same result", () => {
    const first = emissiveRadianceWindow01({ ...base, window: { x: 2, y: 1, width: 10, height: 6 } });
    const window = { x: 5, y: 3, width: 10, height: 6 };
    const moved = emissiveRadianceWindow01({ ...base, window, previous: first });
    expect(moved.epoch).toBe(first.epoch);
    expect(moved.cells).toEqual(emissiveRadianceWindow01({ ...base, window }).cells);
  });

  it("starts over when the lights are sampled differently", () => {
    const first = emissiveRadianceWindow01({ ...base, window: wholeWorld });
    const next = emissiveRadianceWindow01({
      ...base,
      driverExponent: 0.5,
      window: wholeWorld,
      previous: first,
    });
    expect(next.epoch).not.toBe(first.epoch);
    expect(next.cells).not.toEqual(first.cells);
  });

  it("shows the coarse lights where a tile is missing, and the tile once it has loaded", () => {
    const loaded = new Map<string, Uint8Array>();
    const detailTiles: EmissiveDetailTiles = {
      detail: DETAIL,
      tile: (column, row) => loaded.get(`${column}-${row}`) ?? "loading",
    };
    const dark = rasterOf(16, 8, () => 0);
    const options = { ...base, raster: dark, detailTiles, window: { x: 1, y: 1, width: 3, height: 3 } };
    const before = emissiveRadianceWindow01(options);
    expect(before.missingTiles).toEqual([{ column: 0, row: 0 }]);
    expect(Math.max(...before.cells)).toBe(0);
    expect(emissiveRadianceWindow01({ ...options, previous: before })).toBe(before);

    loaded.set("0-0", new Uint8Array(64).fill(255));
    const after = emissiveRadianceWindow01({ ...options, previous: before });
    expect(after.epoch).not.toBe(before.epoch);
    expect(after.missingTiles).toEqual([]);
    expect(Math.min(...after.cells)).toBeCloseTo(1, 6);
  });

  it("works the cells out once when several tiles load, and not for one that failed", () => {
    const answers = new Map<string, Uint8Array | "loading" | "failed">();
    const detailTiles: EmissiveDetailTiles = {
      detail: DETAIL,
      tile: (column, row) => answers.get(`${column}-${row}`) ?? "loading",
    };
    const options = { ...base, detailTiles, window: { x: 4, y: 1, width: 4, height: 3 } };
    const before = emissiveRadianceWindow01(options);
    expect(before.missingTiles).toHaveLength(2);
    answers.set("0-0", new Uint8Array(64).fill(255));
    expect(emissiveRadianceWindow01({ ...options, previous: before })).toBe(before);
    answers.set("1-0", "failed");
    const after = emissiveRadianceWindow01({ ...options, previous: before });
    expect(after.missingTiles).toEqual([{ column: 1, row: 0 }]);
    expect(emissiveRadianceWindow01({ ...options, previous: after })).toBe(after);
  });

  it("leaves the tiles alone while the coarse raster is fine enough", () => {
    const { missingTiles } = emissiveRadianceWindow01({
      ...base,
      worldWidthPx: 16,
      worldHeightPx: 8,
      window: { x: 0, y: 0, width: 16, height: 8 },
      detailTiles: { detail: DETAIL, tile: () => "loading" },
    });
    expect(missingTiles).toEqual([]);
  });
});
