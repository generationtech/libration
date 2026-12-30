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

/** Which city a point of the map is in or near, and how to say so. */

import type { MapPlace } from "./earthMap";
import { haversineKm } from "./eclipse/besselianGeographic";
import { initialBearingDeg, type LonLat } from "./greatCircle";

export type NearPlace = {
  readonly place: MapPlace;
  /** Whether the point is in the city, as well as can be told where it was clicked. */
  readonly isThere: boolean;
  readonly km: number;
};

/** About how far a city reaches from its middle. */
const IN_CITY_KM = 8;
/** Further away than this, a city says little about where a place is. */
const NEAR_KM = 500;
const KM_PER_LATITUDE_DEG = 111;
const DIRECTIONS = [
  "north",
  "northeast",
  "east",
  "southeast",
  "south",
  "southwest",
  "west",
  "northwest",
] as const;

/**
 * The greatest city within `withinDeg` of the point, for a click at the scale of the map cannot tell those
 * apart, or else the nearest one. `places` has the greatest first.
 */
export function nearestPlace(
  places: readonly MapPlace[],
  { lonDeg, latDeg }: LonLat,
  withinDeg: number,
): NearPlace | null {
  const thereKm = Math.max(IN_CITY_KM, withinDeg * KM_PER_LATITUDE_DEG);
  let nearest: NearPlace | null = null;
  for (const place of places) {
    if (Math.abs(place.latDeg - latDeg) * KM_PER_LATITUDE_DEG > NEAR_KM) {
      continue;
    }
    const km = haversineKm(latDeg, lonDeg, place.latDeg, place.lonDeg);
    if (km <= thereKm) {
      return { place, isThere: true, km };
    }
    if (km <= (nearest?.km ?? NEAR_KM)) {
      nearest = { place, isThere: false, km };
    }
  }
  return nearest;
}

/** "Lyon", or "40 km west of Lyon". */
export function describeNearPlace({ place, isThere, km }: NearPlace, from: LonLat): string {
  if (isThere) {
    return place.name;
  }
  const rounded = km < 100 ? Math.round(km) : Math.round(km / 10) * 10;
  const direction = DIRECTIONS[Math.round(initialBearingDeg(place, from) / 45) % 8]!;
  return `${rounded} km ${direction} of ${place.name}`;
}
