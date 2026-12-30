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
 * Makes the bundled ocean currents from the drifter climatology of NOAA's Global Drifter Program.
 *
 *   ./dev npm run earth:currents -- path/to/folder
 *
 * The folder holds `U.nc`, `V.nc`, `SST.nc`, and `N.nc`, one variable of the data set in each.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipEarthMap } from "./earthMapFile";
import { OCEAN_CURRENTS } from "./oceanCurrentNames";
import { createFlow, placeCurrentNames, type SeaGrid, traceCurrents } from "./oceanCurrentsLib";

const OUTPUT = "src/assets/earth/ocean-currents.bin";
const [COLUMNS, ROWS, CELL_DEG] = [1440, 632, 0.25];
const [WEST, SOUTH] = [-179.875, -72.875];

/** The files end with the longitudes, the latitudes, and the values by longitude, as big-endian doubles. */
function readGrid(path: string): SeaGrid {
  const bytes = readFileSync(path);
  const start = bytes.length - (COLUMNS + ROWS + COLUMNS * ROWS) * 8;
  const at = (i: number): number => bytes.readDoubleBE(start + i * 8);
  const corners = [at(0), at(COLUMNS - 1), at(COLUMNS), at(COLUMNS + ROWS - 1)];
  const expected = [WEST, WEST + 359.75, SOUTH, SOUTH + (ROWS - 1) * CELL_DEG];
  if (bytes.toString("latin1", 0, 3) !== "CDF" || corners.some((v, i) => v !== expected[i])) {
    throw new Error(`${path} is not on the grid this tool knows: ${corners.join(", ")}`);
  }
  const values = new Float64Array(COLUMNS * ROWS).map((_, i) =>
    at(COLUMNS + ROWS + (i % COLUMNS) * ROWS + Math.floor(i / COLUMNS)),
  );
  return { columns: COLUMNS, rows: ROWS, cellDeg: CELL_DEG, west: WEST, south: SOUTH, values };
}

const folder = process.argv[2];
if (!folder) {
  throw new Error("Give the folder with the files.");
}
const [east, north, temperature, count] = ["U", "V", "SST", "N"].map((name) =>
  readGrid(join(folder, `${name}.nc`)),
) as [SeaGrid, SeaGrid, SeaGrid, SeaGrid];
const flow = createFlow(east, north, temperature, count);
const lines = traceCurrents(flow);
const file = zipEarthMap(lines, placeCurrentNames(OCEAN_CURRENTS, lines, flow.east));
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${lines.length} lines`);
