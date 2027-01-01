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
/** Every aircraft that is heard, and where each is a while after it was heard (ADR 0060). */

import {
  AIRCRAFT_KINDS,
  type AircraftKind,
  type FlightProviderId,
  type RelayAllAircraftAnswer,
} from "../relay/relayApi";
import { type FlightQuery, parseFlightQuery } from "./flightNumber";
import { altitudeText, speedText } from "./flightText";
import type { LonLat } from "./greatCircle";
import { canonicalLongitudeDeg, wrappedLongitudeDeltaDeg } from "./longitudeContinuity";

export type LiveAircraft = LonLat & {
  /** The aircraft's own address, as in `WatchedFlight.aircraft`. */
  readonly aircraft: string;
  readonly callSign: string | null;
  readonly altitudeFt: number | null;
  readonly speedKt: number | null;
  readonly headingDeg: number | null;
  readonly climbFtMin: number | null;
  readonly heardAtMs: number;
  readonly kind: AircraftKind;
  /** How it moves over the map in a millisecond. */
  readonly lonDegPerMs: number;
  readonly latDegPerMs: number;
};

export type AircraftSnapshot = {
  readonly provider: FlightProviderId;
  readonly atMs: number;
  readonly aircraft: readonly LiveAircraft[];
};

/** How long aircraft are moved on. Then too many have turned or landed for it to be true. */
export const AIRCRAFT_AHEAD_MS = 12 * 60_000;
/** The provider's clock can be ahead of this one. */
const BEFORE_MS = 60_000;
const HOUR_MS = 3_600_000;
const NAUTICAL_MILES_PER_DEG = 60;
const RAD = Math.PI / 180;

export function aircraftSnapshot({ provider, atMs, aircraft }: RelayAllAircraftAnswer): AircraftSnapshot {
  return {
    provider,
    atMs,
    aircraft: aircraft.map(
      ([
        address,
        callSign,
        lonDeg,
        latDeg,
        altitudeFt,
        speedKt,
        headingDeg,
        climbFtMin,
        ageSeconds,
        kind,
      ]) => {
        const degPerMs =
          headingDeg === null ? 0 : (speedKt ?? 0) / NAUTICAL_MILES_PER_DEG / HOUR_MS;
        const heading = (headingDeg ?? 0) * RAD;
        return {
          aircraft: address,
          callSign,
          lonDeg,
          latDeg,
          altitudeFt,
          speedKt,
          headingDeg,
          climbFtMin,
          heardAtMs: atMs - ageSeconds * 1000,
          kind: AIRCRAFT_KINDS[kind] ?? "other",
          lonDegPerMs: (degPerMs * Math.sin(heading)) / Math.max(0.02, Math.cos(latDeg * RAD)),
          latDegPerMs: degPerMs * Math.cos(heading),
        };
      },
    ),
  };
}

/** Whether the time shown is near enough to when the aircraft were heard. */
export function isAircraftTime({ atMs }: AircraftSnapshot, nowMs: number): boolean {
  return nowMs >= atMs - BEFORE_MS && nowMs <= atMs + AIRCRAFT_AHEAD_MS;
}

export function aircraftPlaceAt(aircraft: LiveAircraft, nowMs: number): LonLat {
  const ms = Math.max(0, nowMs - aircraft.heardAtMs);
  return {
    lonDeg: canonicalLongitudeDeg(aircraft.lonDeg + aircraft.lonDegPerMs * ms),
    latDeg: Math.max(-90, Math.min(90, aircraft.latDeg + aircraft.latDegPerMs * ms)),
  };
}

/** The nearest of them on the map, within so many degrees, or null. */
export function aircraftNear(
  all: readonly LiveAircraft[],
  at: LonLat,
  nowMs: number,
  withinDeg: number,
): LiveAircraft | null {
  let nearest: LiveAircraft | null = null;
  let nearestDeg = withinDeg;
  for (const aircraft of all) {
    const place = aircraftPlaceAt(aircraft, nowMs);
    const deg = Math.hypot(
      wrappedLongitudeDeltaDeg(at.lonDeg, place.lonDeg),
      place.latDeg - at.latDeg,
    );
    if (deg <= nearestDeg) {
      nearest = aircraft;
      nearestDeg = deg;
    }
  }
  return nearest;
}

export type AircraftText = {
  readonly name: string;
  readonly movement: string | null;
  /** To look it up as a flight; null when its call sign is not known. */
  readonly query: FlightQuery | null;
};

export function describeAircraft(aircraft: LiveAircraft): AircraftText {
  const { callSign, altitudeFt, climbFtMin, speedKt } = aircraft;
  const query = callSign === null ? null : parseFlightQuery(callSign);
  const names = query ? [query.label, query.airlineName] : [callSign ?? "Aircraft without a call sign"];
  const movement = [
    altitudeFt === null ? null : altitudeText(altitudeFt, climbFtMin),
    speedKt === null ? null : speedText(speedKt),
  ];
  return {
    name: names.filter(Boolean).join(", "),
    movement: movement.filter(Boolean).join(", ") || null,
    query,
  };
}
