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

/** When a satellite can be seen from a place: high enough, in sunlight, and with the place in the dark. */

import { distanceKm, initialBearingDeg, type LonLat } from "./greatCircle";
import { isSunlit, satellitePlaceAt, type SatelliteOrbit, type SatellitePlace } from "./satellites";
import { subsolarPoint } from "./subsolarPoint";

const EARTH_RADIUS_KM = 6371;
const DEG = 180 / Math.PI;
const STEP_MS = 10_000;
/** Lower than this, houses and haze are in the way. */
const SEEN_FROM_DEG = 10;
/** A pass that gets no higher is easily missed. */
const WORTH_FROM_DEG = 20;
/** The Sun at the end of civil twilight, when the bright satellites come out. */
const DARK_BELOW_DEG = -6;

export type VisiblePass = {
  readonly startMs: number;
  readonly endMs: number;
  readonly highestDeg: number;
  /** Where it is first and last seen, clockwise from north. */
  readonly fromDeg: number;
  readonly toDeg: number;
};

export type FlightSample = {
  readonly timeMs: number;
  readonly place: SatellitePlace;
  readonly isSunlit: boolean;
  readonly sun: LonLat;
};

/** Where a satellite will be, step by step, for asking about several places. */
export function flightSamples(
  orbit: Pick<SatelliteOrbit, "satrec">,
  fromMs: number,
  toMs: number,
): FlightSample[] {
  const samples: FlightSample[] = [];
  for (let timeMs = fromMs; timeMs <= toMs; timeMs += STEP_MS) {
    const place = satellitePlaceAt(orbit, timeMs);
    if (place === null) break;
    samples.push({ timeMs, place, isSunlit: isSunlit(place, timeMs), sun: subsolarPoint(timeMs) });
  }
  return samples;
}

/** How high above the horizon a satellite stands, seen from a place; below it, less than 0. */
export function satelliteAltitudeDeg(from: LonLat, satellite: SatellitePlace): number {
  const around = distanceKm(from, satellite) / EARTH_RADIUS_KM;
  const ratio = EARTH_RADIUS_KM / (EARTH_RADIUS_KM + satellite.heightKm);
  return Math.atan2(Math.cos(around) - ratio, Math.sin(around)) * DEG;
}

/** How high the Sun stands at a place, without the lift of the air. */
export function sunAltitudeDeg(from: LonLat, sun: LonLat): number {
  return 90 - (distanceKm(from, sun) / EARTH_RADIUS_KM) * DEG;
}

export function isDarkAt(from: LonLat, utcMs: number): boolean {
  return sunAltitudeDeg(from, subsolarPoint(utcMs)) <= DARK_BELOW_DEG;
}

/** The first pass among the samples that is worth going out for, or null. */
export function firstVisiblePass(samples: readonly FlightSample[], from: LonLat): VisiblePass | null {
  let seen: FlightSample[] = [];
  let highestDeg = 0;
  const pass = (): VisiblePass | null =>
    highestDeg < WORTH_FROM_DEG
      ? null
      : {
          startMs: seen[0]!.timeMs,
          endMs: seen[seen.length - 1]!.timeMs,
          highestDeg,
          fromDeg: initialBearingDeg(from, seen[0]!.place),
          toDeg: initialBearingDeg(from, seen[seen.length - 1]!.place),
        };
  for (const sample of samples) {
    const altitude = satelliteAltitudeDeg(from, sample.place);
    const isSeen =
      altitude >= SEEN_FROM_DEG &&
      sample.isSunlit &&
      sunAltitudeDeg(from, sample.sun) <= DARK_BELOW_DEG;
    if (isSeen) {
      seen.push(sample);
      highestDeg = Math.max(highestDeg, altitude);
    } else if (seen.length > 0) {
      const found = pass();
      if (found) return found;
      seen = [];
      highestDeg = 0;
    }
  }
  return pass();
}
