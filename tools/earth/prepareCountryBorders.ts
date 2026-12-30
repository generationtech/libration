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
 * Makes the bundled country borders from Natural Earth's land boundary lines.
 *
 *   ./dev npm run earth:borders -- path/to/ne_10m_admin_0_boundary_lines_land.geojson
 */

import { readFileSync, writeFileSync } from "node:fs";
import { type EarthLine, zipEarthMap } from "./earthMapFile";
import { joinLines } from "./joinLines";

const OUTPUT = "src/assets/earth/country-borders.bin";

const KIND_BY_CLASS: Readonly<Record<string, "agreed" | "disputed" | null>> = {
  "International boundary (verify)": "agreed",
  "Disputed (please verify)": "disputed",
  "Line of control (please verify)": "disputed",
  "Indefinite (please verify)": "disputed",
  "Indeterminant frontier": "disputed",
  Unrecognized: "disputed",
  // Not borders between countries.
  "Lease limit": null,
  "Overlay limit": null,
};

type Position = readonly [number, number];
type Feature = {
  properties: { FEATURECLA: string };
  geometry:
    | { type: "LineString"; coordinates: Position[] }
    | { type: "MultiLineString"; coordinates: Position[][] };
};

const input = process.argv[2];
if (!input) {
  throw new Error("Give the path of the GeoJSON file.");
}
const { features } = JSON.parse(readFileSync(input, "utf8")) as { features: Feature[] };
const pieces = features.flatMap(({ properties, geometry }): EarthLine[] => {
  const kind = KIND_BY_CLASS[properties.FEATURECLA];
  if (kind === undefined) {
    throw new Error(`Unknown class of border: ${properties.FEATURECLA}`);
  }
  if (kind === null) {
    return [];
  }
  const parts = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
  return parts.map((part) => ({ kind, lonLat: part.flatMap(([lon, lat]) => [lon, lat]) }));
});
const lines = joinLines(pieces);
const file = zipEarthMap(lines);
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${lines.length} lines`);
