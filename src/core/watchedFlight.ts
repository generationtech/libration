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
/** A flight the user looked up: where it was heard, and where it is at a given time (ADR 0057). */

import type { FlightFix, FlightPoint, FlightProviderId } from "../relay/relayApi";
import { distanceKm, greatCircleLonLat, initialBearingDeg, type LonLat, pointAhead } from "./greatCircle";
import { canonicalLongitudeDeg } from "./longitudeContinuity";
import { createMapLine, type MapLine } from "./mapLine";

export type WatchedFlight = {
  readonly provider: FlightProviderId;
  /** What it is called on the map: "LH 401", or the call sign. */
  readonly label: string;
  readonly airlineName: string | null;
  readonly callSign: string;
  readonly aircraft: string;
  readonly registration: string | null;
  readonly typeCode: string | null;
  readonly typeName: string | null;
  /** Where it was heard, oldest first and at least once. Never changed in place. */
  readonly points: readonly FlightPoint[];
  /** What it said when last heard; null when only its track is known. */
  readonly fix: FlightFix | null;
};

export type FlightPosition = LonLat & {
  /** The way it moves over the ground, clockwise from north; null when that is not known. */
  readonly headingDeg: number | null;
  readonly onGround: boolean;
  /** When last heard. */
  readonly altitudeFt: number | null;
  readonly heardAtMs: number;
  /** Heard so long ago that it is shown where that was, and is now somewhere else. */
  readonly isLost: boolean;
  /** On a stretch where nobody heard it, between two places where somebody did. */
  readonly isGuess: boolean;
};

/** Heard this far apart, the way in between is a guess. */
export const FLIGHT_GAP_MS = 10 * 60_000;
/** How long an aircraft is moved on along its heading after it was last heard. */
export const FLIGHT_AHEAD_MS = 5 * 60_000;
/** After this the aircraft is on another journey, or parked. */
const FORGET_AFTER_MS = 24 * 3_600_000;
const HOUR_MS = 3_600_000;
const KM_PER_NAUTICAL_MILE = 1.852;

/** Null before it was first heard, and long after it was last heard. */
export function flightAt(flight: WatchedFlight, nowMs: number): FlightPosition | null {
  const { points, fix } = flight;
  const at = lastHeardIndex(points, nowMs);
  const from = points[at];
  if (!from || nowMs - from.atMs > FORGET_AFTER_MS) {
    return null;
  }
  const { onGround, altitudeFt, atMs: heardAtMs } = from;
  const to = points[at + 1];
  if (to) {
    const share = (nowMs - from.atMs) / (to.atMs - from.atMs);
    const km = distanceKm(from, to);
    const here = placeAhead(from, initialBearingDeg(from, to), km * share);
    // Standing still, or as good as.
    const headingDeg = km > 0.05 ? initialBearingDeg(here, to) : null;
    const isGuess = isGap(from, to);
    return { ...here, headingDeg, onGround, altitudeFt, heardAtMs, isLost: false, isGuess };
  }
  const before = points[at - 1];
  const headingDeg = fix?.headingDeg ?? (before ? initialBearingDeg(before, from) : null);
  const agoMs = nowMs - from.atMs;
  const isLost = !onGround && agoMs > FLIGHT_AHEAD_MS;
  const km =
    ((fix?.speedKt ?? 0) * KM_PER_NAUTICAL_MILE * Math.min(agoMs, FLIGHT_AHEAD_MS)) / HOUR_MS;
  const here =
    onGround || headingDeg === null || km === 0
      ? { lonDeg: from.lonDeg, latDeg: from.latDeg }
      : placeAhead(from, headingDeg, km);
  return { ...here, headingDeg, onGround, altitudeFt, heardAtMs, isLost, isGuess: false };
}

export type FlightTrack = {
  readonly heard: readonly MapLine[];
  /** The shortest ways over the stretches where no receiver heard it. */
  readonly guessed: readonly MapLine[];
};

const NO_TRACK: FlightTrack = { heard: [], guessed: [] };

/** The way it came until `nowMs`, to where it is drawn then. */
export function createFlightTracker(): (flight: WatchedFlight, nowMs: number) => FlightTrack {
  let kept: { points: readonly FlightPoint[]; at: number; track: FlightTrack } | null = null;
  return (flight, nowMs) => {
    const { points } = flight;
    const at = lastHeardIndex(points, nowMs);
    const from = points[at];
    const here = flightAt(flight, nowMs);
    if (!from || !here) {
      return NO_TRACK;
    }
    if (kept?.points !== points || kept.at !== at) {
      kept = { points, at, track: trackThrough(points.slice(0, at + 1)) };
    }
    const { heard, guessed } = kept.track;
    const next = points[at + 1];
    const rest = createMapLine(greatCircleLonLat([from, here]));
    return next && isGap(from, next)
      ? { heard, guessed: [...guessed, rest] }
      : { heard: [...heard, rest], guessed };
  };
}

function trackThrough(points: readonly FlightPoint[]): FlightTrack {
  const heard: MapLine[] = [];
  const guessed: MapLine[] = [];
  let run: FlightPoint[] = [];
  const endRun = (): void => {
    if (run.length > 1) {
      heard.push(createMapLine(greatCircleLonLat(run)));
    }
  };
  points.forEach((point, i) => {
    const before = points[i - 1];
    if (before && isGap(before, point)) {
      endRun();
      guessed.push(createMapLine(greatCircleLonLat([before, point])));
      run = [];
    }
    run.push(point);
  });
  endRun();
  return { heard, guessed };
}

const isGap = (from: FlightPoint, to: FlightPoint): boolean => to.atMs - from.atMs > FLIGHT_GAP_MS;

/** Of the last point at or before the time; -1 when there is none. */
function lastHeardIndex(points: readonly FlightPoint[], nowMs: number): number {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (points[middle]!.atMs <= nowMs) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low - 1;
}

function placeAhead(from: LonLat, bearingDeg: number, km: number): LonLat {
  const { lonDeg, latDeg } = pointAhead(from, bearingDeg, km);
  return { lonDeg: canonicalLongitudeDeg(lonDeg), latDeg };
}
