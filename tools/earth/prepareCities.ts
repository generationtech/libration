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
 * Makes the bundled cities from Natural Earth's populated places.
 *
 *   ./dev npm run earth:cities -- path/to/ne_10m_populated_places.geojson
 */

import { readFileSync, writeFileSync } from "node:fs";
import type { MapPlace } from "../../src/core/earthMap";
import { zipEarthMap } from "./earthMapFile";

const OUTPUT = "src/assets/earth/cities.bin";

type Feature = {
  properties: {
    NAME: string;
    FEATURECLA: string;
    ADM0CAP: number;
    LONGITUDE: number;
    LATITUDE: number;
    MIN_ZOOM: number;
    POP_MAX: number;
  };
};

/** Where the source is behind the world, or leaves an official capital unmarked. */
const RENAMED = new Map([["Nur-Sultan", "Astana"]]);
const FORMER_CAPITALS = new Set(["Abidjan", "Bujumbura", "Dar es Salaam"]);
const CAPITALS_NOT_MARKED = new Set(["Dodoma", "Gitega", "Juba", "Porto-Novo"]);

const input = process.argv[2];
if (!input) {
  throw new Error("Give the path of the GeoJSON file.");
}
const { features } = JSON.parse(readFileSync(input, "utf8")) as { features: Feature[] };
const places = features
  .map(({ properties }) => properties)
  .sort((a, b) => a.MIN_ZOOM - b.MIN_ZOOM || b.POP_MAX - a.POP_MAX)
  .map(
    (city): MapPlace => ({
      lonDeg: city.LONGITUDE,
      latDeg: city.LATITUDE,
      name: RENAMED.get(city.NAME) ?? city.NAME.replace(/\s+/g, " ").trim(),
      isCapital:
        (city.ADM0CAP === 1 && city.FEATURECLA === "Admin-0 capital" && !FORMER_CAPITALS.has(city.NAME)) ||
        CAPITALS_NOT_MARKED.has(city.NAME),
      minZoom: city.MIN_ZOOM,
    }),
  );
const file = zipEarthMap([], [], places);
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${places.length} places`);
