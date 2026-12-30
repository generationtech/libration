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
 * The world divided by whose clock is kept: every time zone, and the sea in bands of longitude. It is
 * the division of the time zone grid, as lines instead of cells, so that it can be drawn.
 *
 * The file is gzipped. Inside is a line of JSON, `{ release, columns, areas, labels }`, then the
 * lines, in variable-length integers: how many, then for each its two areas plus one, its number of
 * points, and its points, each less the one before, zigzag. The first point of a line is less the last
 * of the line before.
 */

import { simplifyLine } from "./simplifyLine";

/**
 * Zones that claim the area: more than one where it is disputed, none where no clock is kept. At sea, the
 * clock of its longitude instead.
 */
export type TimeZoneMapArea =
  | { readonly zones: readonly string[] }
  | { readonly seaOffsetHours: number };

/** Where a line's side is off the map, at a pole. */
export const NO_AREA = -1;

/**
 * Part of the edge between two areas, unwrapped: longitudes from -180 to 180 and latitudes, in pairs.
 * Lines also run along 180° all the way, at -180, whether or not the areas there differ.
 *
 * `lonLat` has one version for each of {@link TIME_ZONE_MAP_DETAIL_DEG}. A small loop comes to nothing
 * in the coarser ones.
 */
export type TimeZoneMapLine = {
  readonly left: number;
  readonly right: number;
  readonly lonLat: readonly Float32Array[];
  readonly bounds: {
    readonly west: number;
    readonly east: number;
    readonly north: number;
    readonly south: number;
  };
};

/** How far a line may be from the grid in each version of it. */
export const TIME_ZONE_MAP_DETAIL_DEG = [0.02, 0.06, 0.15] as const;

/** A good place in an area to say something of it, and how far its nearest edge is. */
export type TimeZoneMapLabel = {
  readonly area: number;
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly radiusDeg: number;
};

export type TimeZoneMap = {
  readonly release: string;
  readonly areas: readonly TimeZoneMapArea[];
  /** Best first. At sea an area has several, from south to north. */
  readonly labels: readonly TimeZoneMapLabel[];
  readonly lines: readonly TimeZoneMapLine[];
};

export function decodeTimeZoneMap(bytes: Uint8Array): TimeZoneMap {
  const headerEnd = bytes.indexOf(10);
  const { columns, ...rest } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(0, headerEnd)),
  ) as Omit<TimeZoneMap, "lines"> & { columns: number };
  let at = headerEnd + 1;
  const read = (): number => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++];
      if (byte === undefined) {
        throw new Error("Time zone map ends early");
      }
      value |= (byte & 127) << shift;
      if (byte < 128) {
        return value;
      }
    }
  };
  const readSigned = (): number => {
    const value = read();
    return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
  };
  const cellDeg = 360 / columns;
  let x = 0;
  let y = 0;
  const lines = Array.from({ length: read() }, (): TimeZoneMapLine => {
    const left = read() - 1;
    const right = read() - 1;
    const lonLat = new Float32Array(read() * 2);
    for (let i = 0; i < lonLat.length; i += 2) {
      x += readSigned();
      y += readSigned();
      lonLat[i] = x * cellDeg - 180;
      lonLat[i + 1] = 90 - y * cellDeg;
    }
    const coarser = TIME_ZONE_MAP_DETAIL_DEG.slice(1).map((toleranceDeg) => {
      const points = simplifyLine(lonLat, toleranceDeg);
      const isLoop =
        lonLat[0] === lonLat[lonLat.length - 2] && lonLat[1] === lonLat[lonLat.length - 1];
      return Float32Array.from(isLoop && points.length <= 6 ? [] : points);
    });
    return { left, right, lonLat: [lonLat, ...coarser], bounds: boundsOf(lonLat) };
  });
  return { ...rest, lines };
}

function boundsOf(lonLat: Float32Array): TimeZoneMapLine["bounds"] {
  const bounds = { west: Infinity, east: -Infinity, north: -Infinity, south: Infinity };
  for (let i = 0; i < lonLat.length; i += 2) {
    bounds.west = Math.min(bounds.west, lonLat[i]!);
    bounds.east = Math.max(bounds.east, lonLat[i]!);
    bounds.south = Math.min(bounds.south, lonLat[i + 1]!);
    bounds.north = Math.max(bounds.north, lonLat[i + 1]!);
  }
  return bounds;
}
