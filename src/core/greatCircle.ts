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

/** The shortest way over a round Earth from one point to another. */

import { haversineKm } from "./eclipse/besselianGeographic";

export type LonLat = { readonly lonDeg: number; readonly latDeg: number };

const RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
const KM_PER_LATITUDE_DEG = 111;
/** Points this far apart or less look like a curve at any zoom. */
const STEP_DEG = 0.5;

export function distanceKm(from: LonLat, to: LonLat): number {
  return haversineKm(from.latDeg, from.lonDeg, to.latDeg, to.lonDeg);
}

/** The nearest of the things within so many degrees of latitude, or null. */
export function nearestWithin<T extends LonLat>(
  things: readonly T[],
  at: LonLat,
  withinDeg: number,
): T | null {
  let nearest: T | null = null;
  let nearestKm = withinDeg * KM_PER_LATITUDE_DEG;
  for (const thing of things) {
    // Most are on another continent, and need no more than this.
    if (Math.abs(thing.latDeg - at.latDeg) > withinDeg) continue;
    const km = distanceKm(at, thing);
    if (km <= nearestKm) {
      nearest = thing;
      nearestKm = km;
    }
  }
  return nearest;
}

/** The way to set out from `from`, clockwise from north, 0 to 360. */
export function initialBearingDeg(from: LonLat, to: LonLat): number {
  const east = (to.lonDeg - from.lonDeg) * RAD;
  const lat0 = from.latDeg * RAD;
  const lat1 = to.latDeg * RAD;
  const y = Math.sin(east) * Math.cos(lat1);
  const x = Math.cos(lat0) * Math.sin(lat1) - Math.sin(lat0) * Math.cos(lat1) * Math.cos(east);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Where one gets to who sets out on a bearing and keeps to the great circle. The longitude is not wrapped. */
export function pointAhead(from: LonLat, bearingDeg: number, km: number): LonLat {
  const a = km / EARTH_RADIUS_KM;
  const bearing = bearingDeg * RAD;
  const lat0 = from.latDeg * RAD;
  const sinLat = Math.sin(lat0) * Math.cos(a) + Math.cos(lat0) * Math.sin(a) * Math.cos(bearing);
  const east = Math.atan2(
    Math.sin(bearing) * Math.sin(a) * Math.cos(lat0),
    Math.cos(a) - Math.sin(lat0) * sinLat,
  );
  return {
    lonDeg: from.lonDeg + east / RAD,
    latDeg: Math.asin(Math.max(-1, Math.min(1, sinLat))) / RAD,
  };
}

/** The point on the other side of the Earth. */
export function oppositePoint({ lonDeg, latDeg }: LonLat): LonLat {
  return { lonDeg: lonDeg > 0 ? lonDeg - 180 : lonDeg + 180, latDeg: -latDeg };
}

/**
 * The shortest way through all the stops, as longitudes and latitudes in pairs at even steps. Longitudes are
 * unwrapped: a way that crosses 180° goes on past it. Between opposite points every way is as short, and it
 * goes by the north pole.
 */
export function greatCircleLonLat(stops: readonly LonLat[]): Float32Array {
  const points: number[] = [];
  let lon = stops[0]?.lonDeg ?? 0;
  const add = (lonDeg: number, latDeg: number): void => {
    lon += ((((lonDeg - lon + 180) % 360) + 360) % 360) - 180;
    points.push(lon, latDeg);
  };
  stops.forEach((to, i) => {
    const from = stops[i - 1];
    if (from) {
      const km = distanceKm(from, to);
      const angle = km / EARTH_RADIUS_KM;
      const isOpposite = angle > Math.PI - 1e-6;
      const bearingDeg = isOpposite ? 0 : initialBearingDeg(from, to);
      const steps = Math.ceil(angle / RAD / STEP_DEG);
      for (let k = 1; k < steps; k++) {
        const { lonDeg, latDeg } = pointAhead(from, bearingDeg, (km * k) / steps);
        add(lonDeg, latDeg);
      }
    }
    add(to.lonDeg, to.latDeg);
  });
  return Float32Array.from(points);
}
