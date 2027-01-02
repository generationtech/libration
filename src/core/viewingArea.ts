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

/** Circles on the globe, as the part of the Earth from which something in space stands above the horizon. */

import type { LonLat } from "./greatCircle";

const RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
/** From north to south along one side. */
const STEPS = 90;
/** Longitude from one point of a fine edge to the next, unless it takes more halvings than this. */
const FINE_STEP_DEG = 4;
const FINE_HALVINGS = 12;

/** From the point below it to the edge of the area, in degrees around the Earth. */
export function viewingRadiusDeg(heightKm: number): number {
  return Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + Math.max(0, heightKm))) / RAD;
}

export function viewingRadiusKm(heightKm: number): number {
  return viewingRadiusDeg(heightKm) * RAD * EARTH_RADIUS_KM;
}

export type ViewingArea = {
  /** The edge as longitudes and latitudes in pairs. Longitudes are not wrapped. */
  readonly edge: Float64Array;
  /** The pole inside the area, around which the edge runs once. Without one, the edge is closed. */
  readonly pole: 90 | -90 | null;
};

export function viewingArea(below: LonLat, heightKm: number): ViewingArea {
  return circleAround(below, viewingRadiusDeg(heightKm));
}

/**
 * All within so many degrees of a place, less than 180. The edge is symmetric to the meridian of the place: the
 * first half is the one to the east of it, the second the one to the west. Each side is worked out by itself, so
 * no step has to guess which way around a pole it went. With `isFine`, steps are short where the edge turns
 * around a pole, too.
 */
export function circleAround({ lonDeg, latDeg }: LonLat, radiusDeg: number, isFine = false): ViewingArea {
  const pole = latDeg + radiusDeg > 90 ? 90 : latDeg - radiusDeg < -90 ? -90 : null;
  const sinR = Math.sin(radiusDeg * RAD);
  const cosR = Math.cos(radiusDeg * RAD);
  const sinLat0 = Math.sin(latDeg * RAD);
  const cosLat0 = Math.cos(latDeg * RAD);
  /** How far east of the place the edge is, and its latitude. */
  const at = (bearing: number): Step => {
    const sinLat = Math.max(-1, Math.min(1, sinLat0 * cosR + cosLat0 * sinR * Math.cos(bearing)));
    const east =
      Math.atan2(Math.sin(bearing) * sinR * cosLat0, cosR - sinLat0 * sinLat) / RAD;
    return { bearing, east, lat: Math.asin(sinLat) / RAD };
  };
  const side: Step[] = [];
  for (let i = 0; i <= STEPS; i++) {
    // Starts at the side of the pole that is inside, where the two ends are 360° apart.
    const to = at(((pole === -90 ? STEPS - i : i) / STEPS) * Math.PI);
    if (isFine && i > 0) addBetween(side, side[side.length - 1]!, to, at, FINE_HALVINGS);
    side.push(to);
  }
  const last = side.length - 1;
  const edge = new Float64Array((2 * last + 1) * 2);
  side.forEach(({ east, lat }, i) => {
    edge[i * 2] = lonDeg + east;
    edge[i * 2 + 1] = lat;
    const mirrored = 2 * last - i;
    edge[mirrored * 2] = lonDeg - east;
    edge[mirrored * 2 + 1] = lat;
  });
  return { edge, pole };
}

type Step = { readonly bearing: number; readonly east: number; readonly lat: number };

function addBetween(
  side: Step[],
  from: Step,
  to: Step,
  at: (bearing: number) => Step,
  halvings: number,
): void {
  if (halvings === 0 || Math.abs(to.east - from.east) <= FINE_STEP_DEG) return;
  const middle = at((from.bearing + to.bearing) / 2);
  addBetween(side, from, middle, at, halvings - 1);
  side.push(middle);
  addBetween(side, middle, to, at, halvings - 1);
}

/** The edge to the east and to the west of the middle of a circle. */
export function sidesOfCircle({ edge }: ViewingArea): { east: Float64Array; west: Float64Array } {
  const middle = (edge.length - 2) / 2;
  return { east: edge.subarray(0, middle + 2), west: edge.subarray(middle) };
}
