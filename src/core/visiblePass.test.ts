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

import { degreesToRadians, ecfToLookAngles, eciToEcf, gstime, propagate } from "satellite.js";
import { describe, expect, it } from "vitest";
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import { isSunlit, satellitePlaceAt } from "./satellites";
import { subsolarPoint } from "./subsolarPoint";
import { firstVisiblePass, flightSamples, isDarkAt, satelliteAltitudeDeg, sunAltitudeDeg } from "./visiblePass";

const NOW = Date.parse(SATELLITES_SCENARIO_UTC);
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const orbit = buildSatellitesScenario("tiangong").orbits[0]!;
const DENVER = { lonDeg: -104.99, latDeg: 39.74 };

/** The same by another way: angles from the orbit itself. */
function lookAt(utcMs: number): { altitudeDeg: number; azimuthDeg: number } {
  const date = new Date(utcMs);
  const { position } = propagate(orbit.satrec, date)!;
  const { elevation, azimuth } = ecfToLookAngles(
    {
      longitude: degreesToRadians(DENVER.lonDeg),
      latitude: degreesToRadians(DENVER.latDeg),
      height: 0,
    },
    eciToEcf(position, gstime(date)),
  );
  return { altitudeDeg: (elevation * 180) / Math.PI, azimuthDeg: (azimuth * 180) / Math.PI };
}

describe("visible passes", () => {
  it("has a satellite as high as its orbit says", () => {
    for (let minute = 0; minute < 1440; minute += 7) {
      const utcMs = NOW + minute * MINUTE_MS;
      const altitude = satelliteAltitudeDeg(DENVER, satellitePlaceAt(orbit, utcMs)!);
      expect(Math.abs(altitude - lookAt(utcMs).altitudeDeg)).toBeLessThan(0.7);
    }
  });

  it("is overhead right above, and far below the horizon on the other side", () => {
    const above = { ...DENVER, heightKm: 400, speedKmS: 7.7 };
    expect(satelliteAltitudeDeg(DENVER, above)).toBeCloseTo(90);
    expect(satelliteAltitudeDeg({ lonDeg: 75.01, latDeg: -39.74 }, above)).toBeCloseTo(-90);
  });

  it("finds passes that are high, in sunlight, and at night", () => {
    const passes = [];
    for (let fromMs = NOW; fromMs < NOW + 20 * DAY_MS; ) {
      const pass = firstVisiblePass(flightSamples(orbit, fromMs, fromMs + 60 * MINUTE_MS), DENVER);
      if (pass) passes.push(pass);
      fromMs = pass ? pass.endMs + 20 * MINUTE_MS : fromMs + 50 * MINUTE_MS;
    }
    expect(passes.length).toBeGreaterThan(3);
    for (const { startMs, endMs, highestDeg, fromDeg, toDeg } of passes) {
      expect(endMs - startMs).toBeLessThan(8 * MINUTE_MS);
      expect(highestDeg).toBeGreaterThanOrEqual(20);
      for (const utcMs of [startMs, endMs]) {
        expect(lookAt(utcMs).altitudeDeg).toBeGreaterThan(9);
        expect(isSunlit(satellitePlaceAt(orbit, utcMs)!, utcMs)).toBe(true);
        expect(sunAltitudeDeg(DENVER, subsolarPoint(utcMs))).toBeLessThanOrEqual(-6);
      }
      const turn = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
      expect(turn(fromDeg, lookAt(startMs).azimuthDeg)).toBeLessThan(2);
      expect(turn(toDeg, lookAt(endMs).azimuthDeg)).toBeLessThan(2);
    }
  });

  it("finds none by day, and none without samples", () => {
    const noonMs = Date.UTC(2026, 5, 21, 19);
    expect(isDarkAt(DENVER, noonMs)).toBe(false);
    expect(isDarkAt(DENVER, noonMs + 12 * 60 * MINUTE_MS)).toBe(true);
    expect(firstVisiblePass([], DENVER)).toBeNull();
  });
});
