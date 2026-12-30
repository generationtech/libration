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

/** A line on the map that does not change, ready to be drawn at any zoom. */

import { simplifyLine } from "./simplifyLine";

/** How far a line may be from the original in each version of it. */
export const MAP_LINE_DETAIL_DEG = [0.02, 0.06, 0.15] as const;

export type MapBounds = {
  readonly west: number;
  readonly east: number;
  readonly north: number;
  readonly south: number;
};

/**
 * Points are longitudes and latitudes in pairs, unwrapped: a line that crosses 180° goes on past it.
 * `lonLat` has one version for each of {@link MAP_LINE_DETAIL_DEG}. A small loop comes to nothing in the
 * coarser ones.
 */
export type MapLine = {
  readonly lonLat: readonly Float32Array[];
  readonly bounds: MapBounds;
};

/** A good place in an area to say something of it, and how far its nearest edge is. */
export type MapLabel = {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly radiusDeg: number;
  readonly text: string;
};

export function createMapLine(lonLat: Float32Array): MapLine {
  const isLoop =
    lonLat[0] === lonLat[lonLat.length - 2] && lonLat[1] === lonLat[lonLat.length - 1];
  const coarser = MAP_LINE_DETAIL_DEG.slice(1).map((toleranceDeg) => {
    const points = simplifyLine(lonLat, toleranceDeg);
    return Float32Array.from(isLoop && points.length <= 6 ? [] : points);
  });
  return { lonLat: [lonLat, ...coarser], bounds: boundsOf(lonLat) };
}

function boundsOf(lonLat: Float32Array): MapBounds {
  const bounds = { west: Infinity, east: -Infinity, north: -Infinity, south: Infinity };
  for (let i = 0; i < lonLat.length; i += 2) {
    bounds.west = Math.min(bounds.west, lonLat[i]!);
    bounds.east = Math.max(bounds.east, lonLat[i]!);
    bounds.south = Math.min(bounds.south, lonLat[i + 1]!);
    bounds.north = Math.max(bounds.north, lonLat[i + 1]!);
  }
  return bounds;
}
