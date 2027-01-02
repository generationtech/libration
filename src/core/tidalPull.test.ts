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

import { Body, GeoVector, KM_PER_AU } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { moonDistanceKm } from "./sublunarPoint";
import { sunDistanceAu } from "./subsolarPoint";
import {
  createTidalPull,
  tidalForces,
  tidalHeightCm,
  tidalPeaks,
  tidalPhaseText,
  tidalPullText,
  type TidalForces,
} from "./tidalPull";

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(iso);

it("knows how far Moon and Sun are", () => {
  for (let day = 0; day < 400; day += 3.3) {
    const utcMs = at("2026-01-01T00:00:00Z") + day * DAY;
    const moon = GeoVector(Body.Moon, new Date(utcMs), false).Length() * KM_PER_AU;
    const sun = GeoVector(Body.Sun, new Date(utcMs), false).Length();
    expect(Math.abs(moonDistanceKm(utcMs) - moon)).toBeLessThan(500);
    expect(Math.abs(sunDistanceAu(utcMs) - sun)).toBeLessThan(0.0002);
  }
});

describe("tidal pull", () => {
  const overEquator = (sunLonDeg: number): TidalForces => ({
    moon: { lonDeg: 0, latDeg: 0 },
    sun: { lonDeg: sunLonDeg, latDeg: 0 },
    moonCm: 36,
    sunCm: 16,
  });

  it("has the known sizes of both tides", () => {
    // The Moon raises 36 cm at its mean distance and the Sun 16, by any textbook; 45 with the Moon at its nearest.
    let [least, most] = [Infinity, 0];
    for (let day = 0; day < 400; day++) {
      const { moonCm, sunCm } = tidalForces(at("2026-01-01T00:00:00Z") + day * DAY);
      least = Math.min(least, moonCm);
      most = Math.max(most, moonCm);
      expect(sunCm).toBeGreaterThan(15.5);
      expect(sunCm).toBeLessThan(17.3);
    }
    expect(least).toBeGreaterThan(29);
    expect(least).toBeLessThan(31);
    expect(most).toBeGreaterThan(43);
    expect(most).toBeLessThan(46);
  });

  it("adds up in line, and subtracts at a right angle", () => {
    expect(tidalPeaks(overEquator(0))[0]).toMatchObject({ lonDeg: 0, latDeg: 0, cm: 52 });
    expect(tidalPeaks(overEquator(180))[0].cm).toBeCloseTo(52, 6);
    const neap = tidalPeaks(overEquator(90))[0];
    expect(neap.cm).toBeCloseTo(36 - 8, 6);
    expect(neap.lonDeg).toBeCloseTo(0, 6);
  });

  it("has its peaks where no other place is higher", () => {
    for (let day = 0; day < 30; day += 1.7) {
      const forces = tidalForces(at("2026-09-01T03:00:00Z") + day * DAY);
      const peaks = tidalPeaks(forces);
      let highest = -Infinity;
      for (let latDeg = -90; latDeg <= 90; latDeg += 3) {
        for (let lonDeg = -180; lonDeg < 180; lonDeg += 3) {
          highest = Math.max(highest, tidalHeightCm(forces, { lonDeg, latDeg }));
        }
      }
      for (const peak of peaks) {
        expect(peak.cm).toBeGreaterThanOrEqual(highest - 1e-9);
        expect(peak.cm - highest).toBeLessThan(0.3);
        expect(tidalHeightCm(forces, peak)).toBeCloseTo(peak.cm, 9);
      }
    }
  });

  it("names spring and neap tides by the Moon", () => {
    // New Moon on 12 August 2026, first quarter on the 20th, full on the 28th.
    expect(tidalPhaseText(at("2026-08-12T17:00:00Z"))).toBe("Spring tides");
    expect(tidalPhaseText(at("2026-08-16T12:00:00Z"))).toBe("Toward neap tides");
    expect(tidalPhaseText(at("2026-08-20T03:00:00Z"))).toBe("Neap tides");
    expect(tidalPhaseText(at("2026-08-24T06:00:00Z"))).toBe("Toward spring tides");
    expect(tidalPhaseText(at("2026-08-28T04:00:00Z"))).toBe("Spring tides");
  });

  it("draws lines of equal height around both peaks, turning with the Moon", () => {
    const pull = createTidalPull();
    const utcMs = at("2026-08-12T17:00:00Z");
    const { contours, moon } = pull(utcMs);
    const forces = tidalForces(utcMs);
    expect(contours.map(({ cm }) => cm)).toEqual([0, 10, 20, 30, 40, 50]);
    for (const { cm, lines } of contours) {
      if (cm >= 10) expect(lines).toHaveLength(2);
      for (const { lonLat } of lines) {
        const points = lonLat[0]!;
        for (let i = 0; i < points.length; i += 2) {
          const place = { lonDeg: points[i]! + moon.lonDeg, latDeg: points[i + 1]! };
          expect(Math.abs(tidalHeightCm(forces, place) - cm)).toBeLessThan(0.3);
        }
      }
    }
    expect(pull(utcMs + 60_000).contours).toBe(contours);
    expect(pull(utcMs + 3_600_000).contours).not.toBe(contours);
  });

  it("says it in words", () => {
    const utcMs = at("2026-08-12T17:00:00Z");
    const [peak] = tidalPeaks(tidalForces(utcMs));
    expect(tidalPullText(utcMs, peak)).toBe(`Tide pull: +${Math.round(peak.cm)} cm`);
    expect(tidalPullText(utcMs, { lonDeg: 0, latDeg: 90 })).toMatch(/^Tide pull: −\d+ cm$/);
  });
});
