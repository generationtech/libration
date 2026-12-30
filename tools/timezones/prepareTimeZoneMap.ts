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
 * Makes the bundled time zone map from the bundled time zone grid.
 *
 *   ./dev npm run timezones:map
 */

import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { decodeTimeZoneGrid } from "../../src/core/timeZoneGrid";
import {
  divideWorld,
  encodeTimeZoneMap,
  placeLabels,
  smoothLines,
  traceLines,
} from "./timeZoneMapLib";

const INPUT = "src/assets/timezones/time-zone-grid.bin";
const OUTPUT = "src/assets/timezones/time-zone-map.bin";
/** In cells. One hides the steps of the cells, and is one screen pixel at the camera's closest. */
const TOLERANCE_CELLS = 1;
/** Labels are placed to within this many cells. */
const LABEL_CELLS = 10;

const grid = decodeTimeZoneGrid(gunzipSync(readFileSync(INPUT)));
const world = divideWorld(grid);
const lines = smoothLines(traceLines(world), TOLERANCE_CELLS);
const file = gzipSync(
  encodeTimeZoneMap(world, lines, placeLabels(world, LABEL_CELLS), grid.release),
  { level: 9 },
);
writeFileSync(OUTPUT, file);
const points = lines.reduce((sum, line) => sum + line.points.length / 2, 0);
console.log(`${OUTPUT}: ${file.length} bytes, ${lines.length} lines, ${points} points`);
