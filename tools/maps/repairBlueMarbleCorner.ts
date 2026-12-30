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
import { blueMarbleCornerGap, blueMarbleCornerRows } from "./blueMarbleCorner.ts";
import { patchJpegTop } from "./jpegTopPatch.ts";

const MAPS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/maps");
const FAMILIES = ["bm", "t", "tb"].map((name) => `equirect-world-blue-marble-${name}-v1`);

/** A clean file still changes a little, because the fill has no texture. */
const DAMAGE_THRESHOLD = 40;

function repair(path: string, width: number): void {
  const { jpeg, largestChange } = patchJpegTop(
    readFileSync(path),
    blueMarbleCornerRows(width),
    (y) => blueMarbleCornerGap(y, width),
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
    repair(join(directory, file), 5400);
  }
  repair(join(MAPS_DIR, "previews", `${family}-thumb.jpg`), 800);
}
