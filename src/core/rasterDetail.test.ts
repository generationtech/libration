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
import { assertRasterDetail, detailTileSrc, type RasterDetail } from "./rasterDetail";

const DETAIL: RasterDetail = {
  srcPattern: "/maps/detail/x/{column}-{row}.webp",
  columns: 8,
  rows: 4,
  tilePx: 1350,
  marginPx: 2,
};

describe("raster detail", () => {
  it("names a tile by column and row", () => {
    expect(detailTileSrc(DETAIL, 3, 1)).toBe("/maps/detail/x/3-1.webp");
  });

  it.each([
    ["a remote address", { srcPattern: "https://example.org/{column}-{row}.webp" }],
    ["a pattern without a row", { srcPattern: "/maps/{column}.webp" }],
    ["a world that is not 2:1", { rows: 3 }],
    ["part of a pixel", { tilePx: 1350.5 }],
    ["a negative margin", { marginPx: -1 }],
  ])("refuses %s", (_name, change) => {
    expect(() => assertRasterDetail(DETAIL, "map")).not.toThrow();
    expect(() => assertRasterDetail({ ...DETAIL, ...change }, "map")).toThrow(/^map detail/);
  });
});
