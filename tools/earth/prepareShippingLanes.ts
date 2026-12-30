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
 * Computes the bundled shipping lanes: the shortest ways by sea between great ports, around the land of
 * Natural Earth.
 *
 *   ./dev npm run earth:lanes -- path/to/ne_10m_land.geojson
 */

import { readFileSync, writeFileSync } from "node:fs";
import { greatCircleLonLat, type LonLat } from "../../src/core/greatCircle";
import { type EarthLine, zipEarthMap } from "./earthMapFile";
import { joinLines } from "./joinLines";
import { createSeaGrid, createSeaWays, type Ring } from "./shippingLanesLib";
import { NARROWS, PASSAGES, PORTS, TRADES } from "./shippingTrades";

const OUTPUT = "src/assets/earth/shipping-lanes.bin";
const CELL_DEG = 0.25;
/** Ice lies beyond these. Cape Horn is just inside. */
const LIMITS = { northDeg: 61, southDeg: -57 };
/** At least so many trades for each kind of lane. */
const KINDS = [
  { kind: "main", trades: 12 },
  { kind: "middle", trades: 4 },
  { kind: "small", trades: 1 },
] as const;
const NARROWS_ZOOM = 0;
const PORTS_ZOOM = 3.6;

type Land = {
  features: {
    geometry: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
  }[];
};

const input = process.argv[2];
if (!input) {
  throw new Error("Give the path of the GeoJSON file.");
}
const { features } = JSON.parse(readFileSync(input, "utf8")) as Land;
const polygons = features.flatMap(({ geometry }) =>
  geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates,
);
const ways = createSeaWays(createSeaGrid(polygons, CELL_DEG), PORTS, PASSAGES, LIMITS);

const legs = new Map<string, { ends: readonly [LonLat, LonLat]; trades: number }>();
for (const [from, ports] of Object.entries(TRADES)) {
  for (const to of ports) {
    const way = ways.wayBetween(from, to);
    for (let i = 1; i < way.length; i++) {
      const ends = [way[i - 1]!, way[i]!] as const;
      const key = ends.map(({ lonDeg, latDeg }) => `${lonDeg},${latDeg}`).sort().join(" ");
      const leg = legs.get(key) ?? { ends, trades: 0 };
      legs.set(key, { ...leg, trades: leg.trades + 1 });
    }
  }
}
const lines = joinLines(
  [...legs.values()].map(
    ({ ends, trades }): EarthLine => ({
      kind: KINDS.find((kind) => trades >= kind.trades)!.kind,
      lonLat: [...greatCircleLonLat(ends)],
    }),
  ),
);
const placesOf = (places: Readonly<Record<string, LonLat>>, minZoom: number) =>
  Object.entries(places).map(([name, at]) => ({ ...at, name, minZoom, isCapital: false }));
const file = zipEarthMap(lines, [], [
  ...placesOf(NARROWS, NARROWS_ZOOM),
  ...placesOf(PORTS, PORTS_ZOOM),
]);
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${legs.size} legs, ${lines.length} lines`);
