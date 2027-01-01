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
/** What the Flights panel says about a watched flight. */

import type { FlightPoint } from "../relay/relayApi";
import type { MapPlace } from "./earthMap";
import type { LonLat } from "./greatCircle";
import { describeNearPlace, nearestPlace } from "./nearestPlace";
import { type FlightPosition, flightAt, type WatchedFlight } from "./watchedFlight";

export type FlightText = {
  readonly status: string;
  readonly facts: readonly { readonly name: string; readonly value: string }[];
};

export type FlightTextOptions = {
  readonly nowMs: number;
  /** The greatest first; empty until they are loaded. */
  readonly places: readonly MapPlace[];
  readonly clock: (utcMs: number) => string;
};

/** An airport can be this far from the middle of its city. */
const AIRPORT_WITHIN_DEG = 0.45;
const MINUTE_MS = 60_000;
/** A smaller change of altitude is the air's doing. */
const CLIMB_FT_MIN = 300;

export function flightText(flight: WatchedFlight, options: FlightTextOptions): FlightText {
  const { nowMs, places, clock } = options;
  const position = flightAt(flight, nowMs);
  return {
    status: position ? statusOf(flight, position, options) : absent(flight, options),
    facts: [
      ...(position && !position.onGround ? movement(flight, position) : []),
      ...ends(flight, nowMs).map(({ name, point }) => {
        const at = near(places, point, name === "First heard" ? 0 : AIRPORT_WITHIN_DEG);
        return { name, value: [at, clock(point.atMs)].filter(Boolean).join(", ") };
      }),
      { name: "Aircraft", value: aircraftName(flight) },
      { name: "Call sign", value: flight.callSign },
    ],
  };
}

function statusOf(
  flight: WatchedFlight,
  position: FlightPosition,
  { nowMs, places }: FlightTextOptions,
): string {
  const { onGround, isLost, isGuess, heardAtMs } = position;
  const at = near(places, position, onGround ? AIRPORT_WITHIN_DEG : 0);
  if (onGround) {
    const verb = hasFlown(flight, nowMs) ? "Landed" : "On the ground";
    return at ? `${verb}: ${at}.` : `${verb}.`;
  }
  if (isLost) {
    return `Last heard ${duration(nowMs - heardAtMs)} ago${at ? `, ${at}` : ""}. It has flown on, out of reach of the receivers on the ground.`;
  }
  if (isGuess) {
    return "In the air, where no receiver heard it. The map shows the shortest way.";
  }
  return at ? `In the air, ${at}.` : "In the air.";
}

function absent({ points }: WatchedFlight, { nowMs, clock }: FlightTextOptions): string {
  const first = points[0]!;
  return nowMs < first.atMs
    ? `Not yet heard at the time shown. It was first heard at ${clock(first.atMs)}.`
    : "Last heard more than a day before the time shown.";
}

function movement({ fix }: WatchedFlight, position: FlightPosition): FlightText["facts"] {
  const { altitudeFt, heardAtMs, isGuess } = position;
  if (isGuess) {
    return [];
  }
  const now = fix?.atMs === heardAtMs ? fix : null;
  return [
    ...(altitudeFt === null
      ? []
      : [{ name: "Altitude", value: altitudeText(altitudeFt, now?.climbFtMin ?? null) }]),
    ...(now?.speedKt == null ? [] : [{ name: "Speed", value: speedText(now.speedKt) }]),
  ];
}

export function altitudeText(altitudeFt: number, climbFtMin: number | null): string {
  const climb = climbFtMin ?? 0;
  const trend =
    climb > CLIMB_FT_MIN ? ", climbing" : climb < -CLIMB_FT_MIN ? ", descending" : "";
  return `${whole(altitudeFt, 1)} ft (${whole(altitudeFt * 0.3048, 10)} m)${trend}`;
}

export function speedText(speedKt: number): string {
  return `${whole(speedKt, 1)} kt (${whole(speedKt * 1.852, 10)} km/h)`;
}

/** Where its track starts, and where it landed if it did by then. */
function ends(
  { points }: WatchedFlight,
  nowMs: number,
): readonly { readonly name: string; readonly point: FlightPoint }[] {
  const past = points.filter(({ atMs }) => atMs <= nowMs);
  const airborne = past.findIndex(({ onGround }) => !onGround);
  if (airborne < 0) {
    return [];
  }
  const landed = past.slice(airborne).find(({ onGround }) => onGround);
  return [
    airborne > 0
      ? { name: "Took off", point: past[airborne - 1]! }
      : { name: "First heard", point: past[0]! },
    ...(landed ? [{ name: "Landed", point: landed }] : []),
  ];
}

const hasFlown = ({ points }: WatchedFlight, nowMs: number): boolean =>
  points.some(({ atMs, onGround }) => atMs <= nowMs && !onGround);

function near(places: readonly MapPlace[], point: LonLat, withinDeg: number): string | null {
  const place = nearestPlace(places, point, withinDeg);
  return place && describeNearPlace(place, point);
}

/** "Airbus A-350-900, D-AIXD". The registers write it in capitals. */
function aircraftName({ typeName, typeCode, registration }: WatchedFlight): string {
  const type = typeName?.replace(
    /\p{L}{4,}/gu,
    (word) => word.charAt(0) + word.slice(1).toLowerCase(),
  );
  return [type ?? typeCode, registration].filter(Boolean).join(", ") || "Not known";
}

function whole(value: number, step: number): string {
  return (Math.round(value / step) * step).toLocaleString("en-US");
}

function duration(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS);
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? `${minutes} min` : `${hours} h ${minutes % 60} min`;
}
