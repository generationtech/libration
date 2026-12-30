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
 * Makes the bundled time zone grid from a timezone-boundary-builder release.
 * `src/assets/timezones/README.md` says where to get one and under what licence.
 *
 *   ./dev npm run timezones:prep -- <release name> <path to combined.json>
 */

import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { encodeTimeZoneGrid, rasterizeZones, type Ring, type ZoneShape } from "./timeZoneGridLib";

/** 0.02° a cell, about 2 km: one screen pixel at the camera's closest. */
const ROWS = 9000;
const OUTPUT = "src/assets/timezones/time-zone-grid.bin";

type Source = {
  features: {
    properties: { tzid: string };
    geometry:
      | { type: "Polygon"; coordinates: Ring[] }
      | { type: "MultiPolygon"; coordinates: Ring[][] };
  }[];
};

const [release, sourcePath] = process.argv.slice(2);
if (!release || !sourcePath) {
  throw new Error("Usage: timezones:prep -- <release name> <path to combined.json>");
}
const source = JSON.parse(readFileSync(sourcePath, "utf8")) as Source;
const shapes = source.features.map(
  ({ properties, geometry }): ZoneShape => ({
    name: properties.tzid,
    rings: geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat(),
  }),
);
const grid = rasterizeZones(shapes, ROWS);
const file = gzipSync(encodeTimeZoneGrid(grid, release), { level: 9 });
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${shapes.length} zones`);
const found = new Set(grid.areas.flat());
const missed = shapes.map(({ name }) => name).filter((name) => !found.has(name));
console.log(`Too small to hold a cell: ${missed.join(", ") || "none"}`);
console.log(`Claimed twice: ${grid.areas.filter((names) => names.length > 1).map((names) => names.join(" + ")).join(", ")}`);
