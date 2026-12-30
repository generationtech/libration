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
 * A finer copy of a full-world equirectangular image, cut into tiles that are fetched only where
 * a zoomed view needs them. Made by `tools/maps/prepareDetailTiles.ts`.
 */
export type RasterDetail = Readonly<{
  /** URL of a tile, with `{column}` and `{row}` in it. Column 0 is at 180° W, row 0 at the north pole. */
  srcPattern: string;
  columns: number;
  rows: number;
  /** Side of the square a tile stands for. */
  tilePx: number;
  /** Pixels of its neighbours a tile image also carries, on every side except beyond the poles. */
  marginPx: number;
}>;

export function detailTileSrc(detail: RasterDetail, column: number, row: number): string {
  return detail.srcPattern.replace("{column}", String(column)).replace("{row}", String(row));
}

export function detailWorldWidthPx(detail: RasterDetail): number {
  return detail.columns * detail.tilePx;
}

export function detailWorldHeightPx(detail: RasterDetail): number {
  return detail.rows * detail.tilePx;
}

/** Throws when a catalog's `detail` cannot be drawn. */
export function assertRasterDetail(detail: RasterDetail, owner: string): void {
  const { srcPattern, columns, rows, tilePx, marginPx } = detail;
  if (!srcPattern.startsWith("/") || !srcPattern.includes("{column}") || !srcPattern.includes("{row}")) {
    throw new Error(`${owner} detail.srcPattern must be an app-root path with {column} and {row}`);
  }
  if (![columns, rows, tilePx].every((n) => Number.isInteger(n) && n > 0) || columns !== rows * 2) {
    throw new Error(`${owner} detail must cover the world 2:1 with whole square tiles`);
  }
  if (!Number.isInteger(marginPx) || marginPx < 0 || marginPx >= tilePx) {
    throw new Error(`${owner} detail.marginPx must be a small whole number`);
  }
}
