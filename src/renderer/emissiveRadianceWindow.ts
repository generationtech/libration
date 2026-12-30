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

/** City-light radiance for the part of the world a zoomed view shows. */

import { detailWorldHeightPx, detailWorldWidthPx, type RasterDetail } from "../core/rasterDetail";
import {
  linearLumaAt,
  linearLumaFromGrayByte,
  linearLumaToCompositionDriver01,
  type EmissiveRasterSampleBuffer,
} from "./emissiveIlluminationRaster";
import { carryOverRasterWindow, sameRasterWindow, type RasterWindow } from "./rasterWindow";

/** Finer tiles of the lights. Asking for a tile, as its gray bytes, is what loads it. */
export type EmissiveDetailTiles = Readonly<{
  detail: RasterDetail;
  tile: (column: number, row: number) => Uint8Array | "loading" | "failed";
}>;

type Tile = { column: number; row: number };

export type EmissiveRadianceWindow = Readonly<{
  /** Stays the same object for as long as cells that were already worked out still hold. */
  epoch: object;
  window: RasterWindow;
  cells: Float32Array;
  inputs: readonly unknown[];
  /** Tiles that were not there when their cells were worked out from the coarse raster. */
  missingTiles: readonly Tile[];
}>;

/** For each cell along one axis, the source texels it is made from and their weights. */
type Taps = { first: Int32Array; count: number; weights: Float32Array };

function wrapIndex(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/**
 * The weights fall off linearly over one cell to each side, or one texel where texels are the
 * larger, so lights neither flicker out between cells nor turn into squares.
 */
function tapsForCells(firstCell: number, cellCount: number, worldCells: number, texels: number): Taps {
  const reach = Math.max(1, texels / worldCells);
  const count = Math.ceil(reach * 2) + 1;
  const first = new Int32Array(cellCount);
  const weights = new Float32Array(cellCount * count);
  for (let i = 0; i < cellCount; i++) {
    const center = ((firstCell + i + 0.5) / worldCells) * texels - 0.5;
    const start = Math.floor(center - reach) + 1;
    first[i] = start;
    let sum = 0;
    for (let k = 0; k < count; k++) {
      sum += Math.max(0, 1 - Math.abs(start + k - center) / reach);
    }
    for (let k = 0; k < count; k++) {
      weights[i * count + k] = Math.max(0, 1 - Math.abs(start + k - center) / reach) / sum;
    }
  }
  return { first, count, weights };
}

/** One resolution of the lights. `readRow` gives linear luma from `firstX` on, past ±180° if need be. */
type LumaSource = {
  width: number;
  height: number;
  readRow: (y: number, firstX: number, out: Float32Array) => void;
};

function coarseSource(raster: EmissiveRasterSampleBuffer): LumaSource {
  return {
    width: raster.width,
    height: raster.height,
    readRow: (y, firstX, out) => {
      for (let i = 0; i < out.length; i++) {
        out[i] = linearLumaAt(raster, wrapIndex(firstX + i, raster.width), y);
      }
    },
  };
}

function coarseLumaBilinear(raster: EmissiveRasterSampleBuffer, u: number, v: number): number {
  const xf = u * raster.width - 0.5;
  const yf = Math.max(0, Math.min(raster.height - 1, v * raster.height - 0.5));
  const x0 = Math.floor(xf);
  const y0 = Math.floor(yf);
  const y1 = Math.min(raster.height - 1, y0 + 1);
  const xa = wrapIndex(x0, raster.width);
  const xb = wrapIndex(x0 + 1, raster.width);
  const tx = xf - x0;
  const top = linearLumaAt(raster, xa, y0) * (1 - tx) + linearLumaAt(raster, xb, y0) * tx;
  const bottom = linearLumaAt(raster, xa, y1) * (1 - tx) + linearLumaAt(raster, xb, y1) * tx;
  return top + (bottom - top) * (yf - y0);
}

/** The tiles, with the coarse raster in place of any that failed. */
function detailSource(raster: EmissiveRasterSampleBuffer, { detail, tile }: EmissiveDetailTiles): LumaSource {
  const { columns, tilePx } = detail;
  const width = detailWorldWidthPx(detail);
  const height = detailWorldHeightPx(detail);
  const tiles = new Map<number, ReturnType<EmissiveDetailTiles["tile"]>>();
  return {
    width,
    height,
    readRow: (y, firstX, out) => {
      const row = Math.floor(y / tilePx);
      for (let i = 0; i < out.length; ) {
        const x = wrapIndex(firstX + i, width);
        const column = Math.floor(x / tilePx);
        const index = row * columns + column;
        const bytes = tiles.get(index) ?? tile(column, row);
        tiles.set(index, bytes);
        const end = Math.min(out.length, i + (column + 1) * tilePx - x);
        if (typeof bytes === "string") {
          for (let k = 0; i < end; i++, k++) {
            out[i] = coarseLumaBilinear(raster, (x + k + 0.5) / width, (y + 0.5) / height);
          }
        } else {
          for (let from = (y - row * tilePx) * tilePx + (x - column * tilePx); i < end; i++, from++) {
            out[i] = linearLumaFromGrayByte(bytes[from]!);
          }
        }
      }
    },
  };
}

/** The tiles that hold every texel a rectangle of cells is made from. */
function tilesUnder(
  rect: RasterWindow,
  worldWidthPx: number,
  worldHeightPx: number,
  detail: RasterDetail,
): Tile[] {
  const { columns, rows } = detail;
  const spareX = Math.max(1, worldWidthPx / detailWorldWidthPx(detail));
  const spareY = Math.max(1, worldHeightPx / detailWorldHeightPx(detail));
  const column = (x: number) => Math.floor((x / worldWidthPx) * columns);
  const row = (y: number) => Math.max(0, Math.min(rows - 1, Math.floor((y / worldHeightPx) * rows)));
  const tiles: Tile[] = [];
  for (let r = row(rect.y - spareY); r <= row(rect.y + rect.height + spareY - 0.001); r++) {
    const last = column(rect.x + rect.width + spareX - 0.001);
    for (let c = column(rect.x - spareX); c <= last; c++) {
      tiles.push({ column: wrapIndex(c, columns), row: r });
    }
  }
  return tiles;
}

function fillRect(args: {
  rect: RasterWindow;
  window: RasterWindow;
  cells: Float32Array;
  worldWidthPx: number;
  worldHeightPx: number;
  driverExponent: number;
  source: LumaSource;
}): void {
  const { rect, window, cells, source } = args;
  const columns = tapsForCells(rect.x, rect.width, args.worldWidthPx, source.width);
  const rows = tapsForCells(rect.y, rect.height, args.worldHeightPx, source.height);
  const firstX = columns.first[0]!;
  const sourceRow = new Float32Array(columns.first[rect.width - 1]! + columns.count - firstX);

  /** Source rows already reduced to one value per column; a few cell rows in turn need each. */
  const reducedRows = new Map<number, Float32Array>();
  const reducedRow = (y: number): Float32Array => {
    const clampedY = Math.max(0, Math.min(source.height - 1, y));
    const kept = reducedRows.get(clampedY);
    if (kept) {
      return kept;
    }
    source.readRow(clampedY, firstX, sourceRow);
    const reduced = new Float32Array(rect.width);
    const { count, weights, first } = columns;
    for (let i = 0, w = 0; i < rect.width; i++) {
      const start = first[i]! - firstX;
      let sum = 0;
      for (let k = 0; k < count; k++) {
        sum += sourceRow[start + k]! * weights[w++]!;
      }
      reduced[i] = sum;
    }
    reducedRows.set(clampedY, reduced);
    return reduced;
  };

  const lumaRow = new Float64Array(rect.width);
  for (let j = 0; j < rect.height; j++) {
    const first = rows.first[j]!;
    lumaRow.fill(0);
    for (let k = 0; k < rows.count; k++) {
      const weight = rows.weights[j * rows.count + k]!;
      if (weight === 0) {
        continue;
      }
      const reduced = reducedRow(first + k);
      for (let i = 0; i < rect.width; i++) {
        lumaRow[i]! += reduced[i]! * weight;
      }
    }
    for (const y of reducedRows.keys()) {
      if (y < Math.min(first, source.height - 1)) {
        reducedRows.delete(y);
      }
    }
    const start = (rect.y + j - window.y) * window.width + (rect.x - window.x);
    for (let i = 0; i < rect.width; i++) {
      cells[start + i] = linearLumaToCompositionDriver01(lumaRow[i]!, args.driverExponent);
    }
  }
}

/**
 * True once tiles that were missing have loaded and no other is still on its way: the cells are
 * worked out again once for all of them, not once for each.
 */
function missingTilesHaveLoaded(
  { missingTiles }: EmissiveRadianceWindow,
  detailTiles: EmissiveDetailTiles | null,
): boolean {
  const answers = missingTiles.map(({ column, row }) => detailTiles?.tile(column, row));
  return !answers.includes("loading") && answers.some((answer) => answer instanceof Uint8Array);
}

/**
 * Emissive radiance of every cell of `window`, in a world of `worldWidthPx` × `worldHeightPx`
 * cells. Uses the detail tiles once the cells are finer than the coarse raster's texels. Pass the
 * last result as `previous`: cells it already holds are copied, unless a tile has loaded since.
 */
export function emissiveRadianceWindow01(options: {
  raster: EmissiveRasterSampleBuffer;
  detailTiles: EmissiveDetailTiles | null;
  driverExponent: number;
  worldWidthPx: number;
  worldHeightPx: number;
  window: RasterWindow;
  previous: EmissiveRadianceWindow | null;
}): EmissiveRadianceWindow {
  const { raster, driverExponent, worldWidthPx, worldHeightPx, window, previous } = options;
  const detailTiles = worldWidthPx > raster.width ? options.detailTiles : null;
  const inputs = [raster, detailTiles, driverExponent, worldWidthPx, worldHeightPx];
  const usable =
    previous &&
    inputs.every((value, i) => Object.is(value, previous.inputs[i])) &&
    !missingTilesHaveLoaded(previous, detailTiles)
      ? previous
      : null;
  if (usable && sameRasterWindow(usable.window, window)) {
    return usable;
  }

  const cells = new Float32Array(window.width * window.height);
  const missing = new Map(
    usable?.missingTiles.map((tile) => [`${tile.column}-${tile.row}`, tile]) ?? [],
  );
  const rects = usable ? carryOverRasterWindow(usable, { window, cells }, 1) : [window];
  const coarse = coarseSource(raster);
  const fine = detailTiles ? detailSource(raster, detailTiles) : null;
  for (const rect of rects) {
    let source = coarse;
    if (detailTiles && fine) {
      const absent = tilesUnder(rect, worldWidthPx, worldHeightPx, detailTiles.detail)
        .map((tile) => ({ tile, answer: detailTiles.tile(tile.column, tile.row) }))
        .filter(({ answer }) => typeof answer === "string");
      for (const { tile } of absent) {
        missing.set(`${tile.column}-${tile.row}`, tile);
      }
      if (!absent.some(({ answer }) => answer === "loading")) {
        source = fine;
      }
    }
    fillRect({ rect, window, cells, worldWidthPx, worldHeightPx, driverExponent, source });
  }
  return {
    epoch: usable?.epoch ?? {},
    window,
    cells,
    inputs,
    missingTiles: [...missing.values()],
  };
}
