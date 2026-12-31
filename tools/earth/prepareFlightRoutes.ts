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
 * Makes `src/assets/earth/flight-routes.bin` from the airports that had flights between them in 2019 and the
 * places of airports. `src/assets/earth/README.md` says where to get both.
 *
 *   ./dev npm run earth:flights -- path/to/od.csv path/to/airports.csv
 */

import { readFileSync, writeFileSync } from "node:fs";
import { FLIGHT_ROUTES_AIRPORTS, FLIGHT_ROUTES_DENSITY_IDS } from "../../src/core/flightRoutes";
import { parseCsv } from "./csv";
import { zipEarthMap } from "./earthMapFile";
import { AIRPORT_CITIES, AIRPORT_CODES } from "./flightRoutesCities";
import { type Airport, countRoutes, rankAirports, routesOf } from "./flightRoutesLib";

const OUTPUT = "src/assets/earth/flight-routes.bin";
/** Names of the best airports show on the whole world, and the rest from closer in. */
const NAMES = [
  { airports: 40, minZoom: 0 },
  { airports: 110, minZoom: 3.6 },
  { airports: Infinity, minZoom: 4.3 },
];

const [pairsPath, airportsPath] = process.argv.slice(2);
if (!pairsPath || !airportsPath) {
  throw new Error("Give the paths of the pairs and the airports.");
}
const routes = routesOf(
  parseCsv(readFileSync(pairsPath, "utf8")).map((row) => row.origin_destination_airport!),
);
const rows = new Map<string, Record<string, string>>();
for (const row of parseCsv(readFileSync(airportsPath, "utf8"))) {
  rows.set(row.ident!, row);
  for (const code of [row.icao_code, row.gps_code]) {
    if (code && !rows.has(code)) {
      rows.set(code, row);
    }
  }
}
const rowOf = (code: string) => rows.get(AIRPORT_CODES[code] ?? code);

const routeCounts = countRoutes(routes);
const airports = [...routeCounts.keys()].flatMap((code): Airport[] => {
  const row = rowOf(code);
  return row ? [{ code, lonDeg: Number(row.longitude_deg), latDeg: Number(row.latitude_deg) }] : [];
});
const ranked = rankAirports(airports, routeCounts, FLIGHT_ROUTES_AIRPORTS.many);
const rankOf = new Map(ranked.map(({ code }, i) => [code, i]));

const lines = routes.flatMap(([from, to]) => {
  const ranks = [rankOf.get(from), rankOf.get(to)];
  if (ranks[0] === undefined || ranks[1] === undefined) {
    return [];
  }
  const kind = FLIGHT_ROUTES_DENSITY_IDS.find((id) => Math.max(ranks[0]!, ranks[1]!) < FLIGHT_ROUTES_AIRPORTS[id])!;
  return [{ kind, lonLat: ranks.flatMap((i) => [ranked[i!]!.lonDeg, ranked[i!]!.latDeg]) }];
});
const cityOf = (code: string) =>
  AIRPORT_CITIES[code] ?? rowOf(code)!.municipality!.replace(/\s*[,(/].*$/, "");
const places = ranked.map(({ code, lonDeg, latDeg }, i) => ({
  lonDeg,
  latDeg,
  name: cityOf(code),
  minZoom: NAMES.find((step) => i < step.airports)!.minZoom,
  isCapital: false,
}));
const names = places.map(({ name }) => name);
const repeated = names.filter((name, i) => names.indexOf(name) !== i);
if (repeated.length > 0) {
  throw new Error(`Two airports of the same name: ${repeated.join(", ")}`);
}

const file = zipEarthMap(lines, [], places);
writeFileSync(OUTPUT, file);
console.log(
  `${OUTPUT}: ${file.length} bytes, ${routes.length} routes in the source between ${routeCounts.size} airports,`,
  `${routeCounts.size - airports.length} of them without a place;`,
  FLIGHT_ROUTES_DENSITY_IDS.map((id) => `${id} ${lines.filter(({ kind }) => kind === id).length}`).join(", "),
);
console.log(names.join(", "));
