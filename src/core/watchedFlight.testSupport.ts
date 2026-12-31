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
import type { FlightFix, FlightPoint } from "../relay/relayApi";
import type { WatchedFlight } from "./watchedFlight";

const MINUTE_MS = 60_000;

export const flightPoint = (
  minutes: number,
  lonDeg: number,
  latDeg: number,
  onGround = false,
): FlightPoint => ({
  atMs: minutes * MINUTE_MS,
  lonDeg,
  latDeg,
  onGround,
  altitudeFt: onGround ? null : 35_000,
});

export const watchedFlight = (
  points: readonly FlightPoint[],
  fix: Partial<FlightFix> = {},
): WatchedFlight => ({
  provider: "adsbLol",
  label: "LH 401",
  airlineName: "Lufthansa",
  callSign: "DLH401",
  aircraft: "3c6704",
  registration: null,
  typeCode: null,
  typeName: null,
  points,
  fix: { ...points[points.length - 1]!, speedKt: 480, headingDeg: 90, climbFtMin: 0, ...fix },
});
