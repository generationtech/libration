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
 * Bundled maps of things on Earth that do not change: borders, plates, currents, cities.
 *
 * The file is gzipped. Inside is a line of JSON, `{ stepsPerDeg, kinds, labels }`, with `places` if there
 * are any, then the lines, in variable-length integers: how many, then for each the place of its kind in `kinds`, its number of
 * points, and its points, each less the one before, zigzag. The first point of a line is less the last
 * of the line before.
 */

import { type MapLabel, type MapLine, createMapLine } from "./mapLine";
import { createVarintReader } from "./varint";

/** Each is also the id of the scene layer that draws it. */
export const EARTH_MAP_IDS = [
  "oceanCurrents",
  "tectonicPlates",
  "countryBorders",
  "cityLabels",
  "shippingLanes",
  "flightRoutes",
] as const;
export type EarthMapId = (typeof EARTH_MAP_IDS)[number];

export type MapPlace = {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly name: string;
  readonly isCapital: boolean;
  /** How far in to show it from. Each step of one is a map twice as wide; 0 is a world of 256 pixels. */
  readonly minZoom: number;
};

export type EarthMap = {
  /** Most important first. */
  readonly labels: readonly MapLabel[];
  readonly lines: Readonly<Record<string, readonly MapLine[]>>;
  /** Most important first. */
  readonly places: readonly MapPlace[];
};

/** Those loaded so far. */
export type EarthMaps = { readonly [K in EarthMapId]?: EarthMap };

export type EarthMapHeader = {
  readonly stepsPerDeg: number;
  readonly kinds: readonly string[];
  readonly labels: readonly MapLabel[];
  /** Name, longitude, latitude, and zoom, then 1 for a capital. */
  readonly places?: readonly (readonly [string, number, number, number, 1?])[];
};

export function decodeEarthMap(bytes: Uint8Array): EarthMap {
  const headerEnd = bytes.indexOf(10);
  const { stepsPerDeg, kinds, labels, places = [] } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(0, headerEnd)),
  ) as EarthMapHeader;
  const { read, readSigned } = createVarintReader(bytes, headerEnd + 1);
  const lines = kinds.map((): MapLine[] => []);
  let x = 0;
  let y = 0;
  for (let left = read(); left > 0; left--) {
    const kind = read();
    const lonLat = new Float32Array(read() * 2);
    for (let i = 0; i < lonLat.length; i += 2) {
      x += readSigned();
      y += readSigned();
      lonLat[i] = x / stepsPerDeg;
      lonLat[i + 1] = y / stepsPerDeg;
    }
    lines[kind]!.push(createMapLine(lonLat));
  }
  return {
    labels,
    lines: Object.fromEntries(kinds.map((kind, i) => [kind, lines[i]!])),
    places: places.map(([name, lonDeg, latDeg, minZoom, capital]) => ({
      lonDeg,
      latDeg,
      name,
      isCapital: capital === 1,
      minZoom,
    })),
  };
}
