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
import type { RelayAircraftRow } from "../relay/relayApi";
import { type AircraftSnapshot, aircraftSnapshot } from "./liveAircraft";

export const HEARD_AT_MS = Date.parse("2026-12-31T12:00:00Z");

/** An airliner at 36,000 ft, flying east on the equator at one degree in ten minutes, heard just now. */
export function aircraftRow(
  over: {
    aircraft?: string;
    callSign?: string | null;
    lonDeg?: number;
    latDeg?: number;
    altitudeFt?: number | null;
    speedKt?: number | null;
    headingDeg?: number | null;
    ageSeconds?: number;
    kind?: number;
  } = {},
): RelayAircraftRow {
  const { aircraft = "3c6704", callSign = "DLH401", lonDeg = 0, latDeg = 0, altitudeFt = 36_000 } = over;
  const { speedKt = 360, headingDeg = 90, ageSeconds = 0, kind = 0 } = over;
  return [aircraft, callSign, lonDeg, latDeg, altitudeFt, speedKt, headingDeg, 0, ageSeconds, kind];
}

export const snapshotOf = (...aircraft: readonly RelayAircraftRow[]): AircraftSnapshot =>
  aircraftSnapshot({ provider: "openSky", atMs: HEARD_AT_MS, aircraft, asksLeft: null });
