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
 * Cuts a full-world image into the detail tiles a zoomed view draws over the ordinary one.
 *
 *   ./dev npm run maps:detail -- <source image> <output directory> [--gray] [--blue-marble-corner]
 *
 * Writes `<column>-<row>.webp`, column 0 at 180° W and row 0 at the north pole. A tile carries a
 * few pixels of its neighbours on every side except at the poles, so that no seam shows between
 * tiles drawn at any size; gray tiles are data rather than pictures, and have none.
 * The layout must match the `detail` entry in the catalog that names the tiles.
 */

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { blueMarbleCornerGap, blueMarbleCornerRows } from "./blueMarbleCorner.ts";
import { cutTile } from "./cutTile.ts";
import { fillRow } from "./jpegTopPatch.ts";

const COLUMNS = 8;
const ROWS = 4;
const TILE_PX = 1350;
const PICTURE_MARGIN_PX = 2;
const WIDTH = COLUMNS * TILE_PX;
const HEIGHT = ROWS * TILE_PX;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { gray: { type: "boolean" }, "blue-marble-corner": { type: "boolean" } },
});
const [source, outDir] = positionals;
if (!source || !outDir) {
  console.error("usage: maps:detail <source image> <output directory> [--gray] [--blue-marble-corner]");
  process.exit(1);
}

const format = values.gray ? "gray" : "rgb";
const channels = values.gray ? 1 : 3;
const marginPx = values.gray ? 0 : PICTURE_MARGIN_PX;

/** Lets ImageMagick hold a whole-world image; its packaged limits are meant for web uploads. */
const env = {
  ...process.env,
  MAGICK_CONFIGURE_PATH: join(dirname(fileURLToPath(import.meta.url)), "imagemagick"),
};

/** The size hint makes ImageMagick halve a large JPEG while decoding it. */
const pixels = execFileSync(
  "convert",
  ["-define", `jpeg:size=${WIDTH}x${HEIGHT}`, source, "-filter", "Box", "-resize", `${WIDTH}x${HEIGHT}!`]
    .concat(values.gray ? ["-colorspace", "Gray"] : [])
    .concat(["-depth", "8", `${format}:-`]),
  { env, maxBuffer: WIDTH * HEIGHT * channels + 1024 },
);
if (pixels.length !== WIDTH * HEIGHT * channels) {
  throw new Error(`expected ${WIDTH * HEIGHT * channels} bytes of pixels, got ${pixels.length}`);
}

if (values["blue-marble-corner"]) {
  const row = new Float64Array(WIDTH);
  for (let y = 0; y < blueMarbleCornerRows(WIDTH); y += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const at = (x: number): number => (y * WIDTH + x) * channels + channel;
      for (let x = 0; x < WIDTH; x += 1) row[x] = pixels[at(x)]!;
      fillRow(row, 0, WIDTH, blueMarbleCornerGap(y, WIDTH));
      for (let x = 0; x < WIDTH; x += 1) pixels[at(x)] = Math.round(row[x]!);
    }
  }
}

function writeTile(column: number, row: number): Promise<void> {
  const tile = cutTile({ pixels, width: WIDTH, height: HEIGHT, channels }, column, row, TILE_PX, marginPx);
  return new Promise((resolve, reject) => {
    const encoder = spawn(
      "convert",
      ["-size", `${tile.width}x${tile.height}`, "-depth", "8", `${format}:-`]
        .concat(["-quality", values.gray ? "90" : "80", "-define", "webp:method=6"])
        .concat([join(outDir!, `${column}-${row}.webp`)]),
      { stdio: ["pipe", "inherit", "inherit"], env: { ...env, MAGICK_THREAD_LIMIT: "1" } },
    );
    encoder.on("error", reject);
    encoder.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`convert exited ${code}`))));
    encoder.stdin.end(tile.pixels);
  });
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const tiles = Array.from({ length: COLUMNS * ROWS }, (_, i) => [i % COLUMNS, Math.floor(i / COLUMNS)] as const);
const workers = Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  for (let tile = tiles.pop(); tile; tile = tiles.pop()) await writeTile(...tile);
});
await Promise.all(workers);
console.log(`${COLUMNS * ROWS} tiles in ${outDir}`);
