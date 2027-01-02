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

import { describe, expect, it } from "vitest";
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import { distanceKm } from "./greatCircle";
import {
  describeSatellite,
  HUBBLE_CATALOGUE_NUMBER,
  isOrbitGood,
  isSunlit,
  satelliteOf,
  satellitePath,
  satellitePlaceAt,
  shipsAt,
  TIANGONG_CATALOGUE_NUMBER,
  type SatelliteOrbit,
} from "./satellites";
import type { SatelliteGroupId } from "./satellitesPresentation";
import { subsolarPoint } from "./subsolarPoint";

const NOW = Date.parse(SATELLITES_SCENARIO_UTC);
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

function orbitOf(group: SatelliteGroupId, id: string): SatelliteOrbit {
  const found = buildSatellitesScenario(group).orbits.find((orbit) => orbit.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
}
const tiangong = orbitOf("tiangong", TIANGONG_CATALOGUE_NUMBER);
const hubble = orbitOf("hubble", HUBBLE_CATALOGUE_NUMBER);
const placeOf = (orbit: SatelliteOrbit, utcMs = NOW) => {
  const place = satellitePlaceAt(orbit, utcMs);
  if (!place) throw new Error("no place");
  return place;
};

describe("satellites", () => {
  it("puts them as high, as fast, and as far north as their orbits are", () => {
    for (const [orbit, heightKm, tiltDeg] of [
      [tiangong, 385, 41.5],
      [hubble, 480, 28.5],
    ] as const) {
      const places = Array.from({ length: 96 }, (_, i) => placeOf(orbit, NOW + i * MINUTE_MS));
      for (const place of places) {
        expect(Math.abs(place.heightKm - heightKm)).toBeLessThan(30);
        expect(Math.abs(place.speedKmS - 7.65)).toBeLessThan(0.1);
      }
      expect(Math.max(...places.map(({ latDeg }) => latDeg))).toBeCloseTo(tiltDeg, 0);
    }
  });

  it("keeps a geostationary satellite over its place", () => {
    const goes = buildSatellitesScenario("weather").orbits.find(
      ({ catalogueName }) => catalogueName === "GOES 19",
    );
    const places = [0, 6, 12, 18].map((hours) => placeOf(goes!, NOW + hours * 60 * MINUTE_MS));
    for (const place of places) {
      expect(distanceKm(place, { lonDeg: -75.2, latDeg: 0 })).toBeLessThan(100);
      expect(Math.abs(place.heightKm - 35_786)).toBeLessThan(60);
    }
  });

  it("trusts an orbit for some days: fewer for what flies low", () => {
    const high = buildSatellitesScenario("navigation").orbits[0]!;
    for (const [orbit, days] of [
      [tiangong, 3],
      [high, 14],
    ] as const) {
      expect(isOrbitGood(orbit, orbit.measuredAtMs - days * DAY_MS)).toBe(true);
      expect(isOrbitGood(orbit, orbit.measuredAtMs + days * DAY_MS)).toBe(true);
      expect(isOrbitGood(orbit, orbit.measuredAtMs + days * DAY_MS + 1)).toBe(false);
    }
  });

  it("follows the way of the next orbit on past the edge of the map", () => {
    const path = satellitePath(tiangong, NOW);
    const at = (i: number) => ({ lonDeg: path[i * 2]!, latDeg: path[i * 2 + 1]! });
    const end = placeOf(tiangong, NOW + tiangong.periodMs);
    expect(distanceKm(at(0), placeOf(tiangong))).toBeLessThan(1);
    expect(distanceKm(at(path.length / 2 - 1), end)).toBeLessThan(1);
    for (let i = 1; i < path.length / 2; i++) {
      expect(Math.abs(at(i).lonDeg - at(i - 1).lonDeg)).toBeLessThan(10);
    }
    // Once around, less what the Earth turned meanwhile.
    expect(path[path.length - 2]! - path[0]!).toBeCloseTo(337, -1);
  });

  it("knows the Earth's shadow, which reaches less around a satellite that is high", () => {
    const sun = subsolarPoint(NOW);
    const midnight = { lonDeg: sun.lonDeg + 180, latDeg: -sun.latDeg, speedKmS: 7.7 };
    expect(isSunlit({ ...sun, heightKm: 400, speedKmS: 7.7 }, NOW)).toBe(true);
    expect(isSunlit({ ...midnight, heightKm: 400 }, NOW)).toBe(false);
    expect(isSunlit({ ...midnight, heightKm: 36_000 }, NOW)).toBe(false);
    const evening = { ...midnight, lonDeg: sun.lonDeg + 105, latDeg: 0 };
    expect(isSunlit({ ...evening, heightKm: 100 }, NOW)).toBe(false);
    expect(isSunlit({ ...evening, heightKm: 800 }, NOW)).toBe(true);
  });

  it("finds the ships at Tiangong, and not one elsewhere", () => {
    const others = buildSatellitesScenario("tiangong").orbits;
    expect(shipsAt(placeOf(tiangong), others, NOW)).toEqual(["Tianzhou 10"]);
    const away = placeOf(tiangong, NOW + 10 * MINUTE_MS);
    expect(shipsAt(away, others, NOW)).toEqual([]);
  });

  it("says what a clicked one is", () => {
    const text = describeSatellite(satelliteOf(tiangong, "tiangong"), placeOf(tiangong), NOW, ["Tianzhou 10"]);
    expect(text).toMatchInlineSnapshot(`
      {
        "details": [
          "Chinese space station",
          "Docked: Tianzhou 10",
          "391 km up, 27,600 km/h",
          "Once around in 92 minutes",
          "In sunlight",
          "Above the horizon up to 2,180 km away",
        ],
        "name": "Tiangong",
      }
    `);
    const gps = buildSatellitesScenario("navigation").orbits.find(({ catalogueName }) =>
      catalogueName.includes("PRN 24"),
    )!;
    expect(describeSatellite(satelliteOf(gps, "navigation"), placeOf(gps), NOW)).toMatchInlineSnapshot(`
      {
        "details": [
          "Navigation satellite, United States",
          "20,000 km up, 14,000 km/h",
          "Once around in 11 h 58 min",
          "In sunlight",
          "Above the horizon up to 8,450 km away",
        ],
        "name": "GPS 24",
      }
    `);
  });
});
