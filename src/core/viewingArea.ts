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

/** The part of the Earth from which something in space stands above the horizon. */

import type { LonLat } from "./greatCircle";

const RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
/** From north to south along one side. */
const STEPS = 90;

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

/**
 * The edge is a circle around the point below, symmetric to its meridian. Each side is worked out by itself,
 * so no step has to guess which way around a pole it went.
 */
export function viewingArea({ lonDeg, latDeg }: LonLat, heightKm: number): ViewingArea {
  const radiusDeg = viewingRadiusDeg(heightKm);
  const pole = latDeg + radiusDeg > 90 ? 90 : latDeg - radiusDeg < -90 ? -90 : null;
  const sinR = Math.sin(radiusDeg * RAD);
  const cosR = Math.cos(radiusDeg * RAD);
  const sinLat0 = Math.sin(latDeg * RAD);
  const cosLat0 = Math.cos(latDeg * RAD);
  const edge = new Float64Array((2 * STEPS + 1) * 2);
  for (let i = 0; i <= STEPS; i++) {
    // Starts at the side of the pole that is inside, where the two ends are 360° apart.
    const bearing = ((pole === -90 ? STEPS - i : i) / STEPS) * Math.PI;
    const sinLat = Math.max(-1, Math.min(1, sinLat0 * cosR + cosLat0 * sinR * Math.cos(bearing)));
    const east =
      Math.atan2(Math.sin(bearing) * sinR * cosLat0, cosR - sinLat0 * sinLat) / RAD;
    const lat = Math.asin(sinLat) / RAD;
    edge[i * 2] = lonDeg + east;
    edge[i * 2 + 1] = lat;
    const mirrored = 2 * STEPS - i;
    edge[mirrored * 2] = lonDeg - east;
    edge[mirrored * 2 + 1] = lat;
  }
  return { edge, pole };
}
