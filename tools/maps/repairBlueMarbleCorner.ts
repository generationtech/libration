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
 * NASA's Blue Marble month images carry a pale wedge over the Arctic Ocean where the two edges of
 * the map meet: most of row 0 at the right, narrowing to a few pixels by row 95. This fills it
 * from the ocean on both sides, in place. Files that are already clean are left alone.
 *
 * Run after preparing a Blue Marble family again: `./dev npm run maps:repair-corner`.
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { patchJpegTop, type EdgeGap } from "./jpegTopPatch.ts";

const MAPS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/maps");
const FAMILIES = ["bm", "t", "tb"].map((name) => `equirect-world-blue-marble-${name}-v1`);

/** The images the wedge was measured on. */
const SOURCE_WIDTH = 5400;
const SOURCE_ROWS = 96;

/** A clean file still changes a little, because the fill has no texture. */
const DAMAGE_THRESHOLD = 40;

/** `[first row the entry no longer covers, pixels]`, with a margin around the measured wedge. */
const RIGHT_GAP = [
  [1, 700],
  [2, 160],
  [3, 110],
  [4, 90],
  [5, 75],
  [6, 66],
  [7, 50],
  [8, 30],
  [14, 24],
  [40, 12],
  [SOURCE_ROWS, 8],
] as const;
const LEFT_GAP = [
  [8, 10],
  [16, 5],
  [64, 3],
  [SOURCE_ROWS, 2],
] as const;

function gapFor(table: readonly (readonly [number, number])[], row: number): number {
  return table.find(([end]) => row < end)![1];
}

function repair(path: string, width: number): void {
  const scale = SOURCE_WIDTH / width;
  const gapAt = (y: number): EdgeGap => {
    const sourceRow = Math.floor(y * scale);
    return {
      left: Math.ceil(gapFor(LEFT_GAP, sourceRow) / scale),
      right: Math.ceil(gapFor(RIGHT_GAP, sourceRow) / scale),
    };
  };
  const { jpeg, largestChange } = patchJpegTop(
    readFileSync(path),
    Math.ceil(SOURCE_ROWS / scale),
    gapAt,
  );
  const damaged = largestChange > DAMAGE_THRESHOLD;
  if (damaged) writeFileSync(path, jpeg);
  console.log(
    `${damaged ? "repaired" : "clean   "} ${relative(MAPS_DIR, path)} (${largestChange.toFixed(0)})`,
  );
}

for (const family of FAMILIES) {
  const directory = join(MAPS_DIR, "variants", family);
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".jpg")).sort()) {
    repair(join(directory, file), SOURCE_WIDTH);
  }
  repair(join(MAPS_DIR, "previews", `${family}-thumb.jpg`), 800);
}
repair(join(MAPS_DIR, "world-equirectangular-topography.jpg"), SOURCE_WIDTH);
repair(join(MAPS_DIR, "previews", "world-equirectangular-topography-thumb.jpg"), 800);
