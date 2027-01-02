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

/** Satellites: where they are at an instant, by SGP4 from their measured orbits, and what is said of them. */

import { degreesLat, degreesLong, eciToGeodetic, gstime, propagate, type SatRec } from "satellite.js";
import { distanceKm, type LonLat } from "./greatCircle";
import { satelliteName, type SatelliteGroupKind } from "./satelliteNames";
import type { SatelliteGroupId } from "./satellitesPresentation";
import { subsolarPoint } from "./subsolarPoint";
import { viewingRadiusKm } from "./viewingArea";

export const ISS_CATALOGUE_NUMBER = "25544";
export const TIANGONG_CATALOGUE_NUMBER = "48274";
export const HUBBLE_CATALOGUE_NUMBER = "20580";

/** One satellite's orbit as it was measured at an instant. */
export type SatelliteOrbit = {
  /** Its number in the catalogue, which stays the same as long as it flies. */
  readonly id: string;
  readonly catalogueName: string;
  readonly measuredAtMs: number;
  readonly periodMs: number;
  readonly satrec: SatRec;
};

export type Satellite = SatelliteOrbit & {
  readonly group: SatelliteGroupId;
  readonly name: string;
  readonly what: string;
};

export type SatellitePlace = LonLat & { readonly heightKm: number; readonly speedKmS: number };

const DAY_MS = 86_400_000;
/** Air slows what flies low, and nobody knows by how much. */
const LOW_GOOD_FOR_MS = 3 * DAY_MS;
const HIGH_GOOD_FOR_MS = 14 * DAY_MS;
/** About 2,000 km up. */
const HIGH_FROM_PERIOD_MS = 128 * 60_000;
const EARTH_RADIUS_KM = 6371;
const RAD = Math.PI / 180;

/** Away from the instant of its measurement an orbit says less and less about where the satellite is. */
export function isOrbitGood({ measuredAtMs, periodMs }: SatelliteOrbit, utcMs: number): boolean {
  const goodForMs = periodMs < HIGH_FROM_PERIOD_MS ? LOW_GOOD_FOR_MS : HIGH_GOOD_FOR_MS;
  return Math.abs(utcMs - measuredAtMs) <= goodForMs;
}

/** Null when it cannot be known, as for one that has burnt up. */
export function satellitePlaceAt(
  { satrec }: Pick<SatelliteOrbit, "satrec">,
  utcMs: number,
): SatellitePlace | null {
  const date = new Date(utcMs);
  // The type leaves out that there is none after an error.
  const at = propagate(satrec, date) as ReturnType<typeof propagate> | null;
  if (at === null) return null;
  const { longitude, latitude, height } = eciToGeodetic(at.position, gstime(date));
  const lonDeg = degreesLong(longitude);
  const latDeg = degreesLat(latitude);
  if (!Number.isFinite(lonDeg) || !Number.isFinite(latDeg) || !(height > 0)) return null;
  const { x, y, z } = at.velocity;
  return { lonDeg, latDeg, heightKm: height, speedKmS: Math.hypot(x, y, z) };
}

const PATH_STEPS = 180;

export function satellitePathStepMs({ periodMs }: SatelliteOrbit): number {
  return periodMs / PATH_STEPS;
}

/** The way over the ground in one orbit from an instant on, as longitudes and latitudes in pairs, not wrapped. */
export function satellitePath(orbit: SatelliteOrbit, fromMs: number): Float64Array {
  const points: number[] = [];
  let lon: number | null = null;
  for (let i = 0; i <= PATH_STEPS; i++) {
    const place = satellitePlaceAt(orbit, fromMs + (i / PATH_STEPS) * orbit.periodMs);
    if (place === null) break;
    lon =
      lon === null ? place.lonDeg : lon + ((((place.lonDeg - lon + 180) % 360) + 360) % 360) - 180;
    points.push(lon, place.latDeg);
  }
  return Float64Array.from(points);
}

/** Whether the Sun shines on it, or the Earth is in between. */
export function isSunlit({ lonDeg, latDeg, heightKm }: SatellitePlace, utcMs: number): boolean {
  const sun = subsolarPoint(utcMs);
  const towardSun =
    Math.sin(latDeg * RAD) * Math.sin(sun.latDeg * RAD) +
    Math.cos(latDeg * RAD) * Math.cos(sun.latDeg * RAD) * Math.cos((lonDeg - sun.lonDeg) * RAD);
  const fromAxisKm = (EARTH_RADIUS_KM + heightKm) * Math.sqrt(Math.max(0, 1 - towardSun ** 2));
  return towardSun >= 0 || fromAxisKm > EARTH_RADIUS_KM;
}

const KIND_OF_GROUP: Record<SatelliteGroupId, SatelliteGroupKind> = {
  tiangong: "main",
  hubble: "main",
  bright: "bright",
  navigation: "navigation",
  weather: "weather",
  amateur: "amateur",
};

export function satelliteOf(orbit: SatelliteOrbit, group: SatelliteGroupId): Satellite {
  return { ...orbit, group, ...satelliteName(orbit.catalogueName, KIND_OF_GROUP[group]) };
}

/** Ships that carry people or supplies to Tiangong. */
const SHIP = /^(SZ|SHENZHOU|TIANZHOU|MENGZHOU|QINGZHOU|HAOLONG)[- ]\d+$/;
/** What is docked has an orbit measured apart, and so seems to be some way off. */
const DOCKED_WITHIN_KM = 25;

/** The names of the ships at a station, out of all that fly near the stations. */
export function shipsAt(
  station: SatellitePlace,
  others: readonly SatelliteOrbit[],
  utcMs: number,
): string[] {
  return others
    .filter((other) => {
      if (!SHIP.test(other.catalogueName.trim()) || !isOrbitGood(other, utcMs)) return false;
      const place = satellitePlaceAt(other, utcMs);
      return (
        place !== null &&
        distanceKm(place, station) <= DOCKED_WITHIN_KM &&
        Math.abs(place.heightKm - station.heightKm) <= DOCKED_WITHIN_KM
      );
    })
    .map(({ catalogueName }) => satelliteName(catalogueName, "main").name);
}

export type SatelliteText = { readonly name: string; readonly details: readonly string[] };

export function describeSatellite(
  { name, what, periodMs }: Satellite,
  place: SatellitePlace,
  utcMs: number,
  ships: readonly string[] = [],
): SatelliteText {
  const { heightKm, speedKmS } = place;
  return {
    name,
    details: [
      what,
      ...(ships.length > 0 ? [`Docked: ${ships.join(", ")}`] : []),
      `${rounded(heightKm)} km up, ${rounded(speedKmS * 3600)} km/h`,
      `Once around in ${duration(periodMs)}`,
      isSunlit(place, utcMs) ? "In sunlight" : "In the Earth’s shadow",
      `Above the horizon up to ${rounded(viewingRadiusKm(heightKm))} km away`,
    ],
  };
}

/** To about three digits, which is all that stays true while it is read. */
function rounded(value: number): string {
  const step = value < 1000 ? 1 : value < 10_000 ? 10 : 100;
  return (Math.round(value / step) * step).toLocaleString("en-US");
}

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  return minutes < 180
    ? `${minutes} minutes`
    : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
