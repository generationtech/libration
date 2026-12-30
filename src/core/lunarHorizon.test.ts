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
import { lunarHorizonCurves, moonlitNightArea, type LatLonDeg } from "./lunarHorizon";
import { geometricMoonAltitudeDeg, geometricMoonAzimuthDeg } from "./eclipse/lunarVisibilityGeometry";
import { sublunarPoint } from "./sublunarPoint";
import { subsolarPoint } from "./subsolarPoint";

const altitude = (p: LatLonDeg, beneath: LatLonDeg) =>
  geometricMoonAltitudeDeg(p.latDeg, p.lonDeg, beneath.latDeg, beneath.lonDeg);

/** Whether a point is inside the area, by counting ring crossings toward the pole that is not inside. */
function contains(area: NonNullable<ReturnType<typeof moonlitNightArea>>, p: LatLonDeg): boolean {
  const toward = area.pole === "north" ? -1 : 1;
  const closed = [...area.ring];
  const first = closed[0]!;
  const last = closed[closed.length - 1]!;
  const delta = ((((first.lonDeg - last.lonDeg + 180) % 360) + 360) % 360) - 180;
  closed.push({ latDeg: first.latDeg, lonDeg: last.lonDeg + delta });
  let crossings = 0;
  for (let i = 1; i < closed.length; i += 1) {
    const a = closed[i - 1]!;
    const b = closed[i]!;
    for (let k = -2; k <= 2; k += 1) {
      const lon = p.lonDeg + 360 * k;
      if (a.lonDeg <= lon !== b.lonDeg <= lon) {
        const t = (lon - a.lonDeg) / (b.lonDeg - a.lonDeg);
        if ((a.latDeg + t * (b.latDeg - a.latDeg) - p.latDeg) * toward > 0) {
          crossings += 1;
        }
      }
    }
  }
  return crossings % 2 === 1;
}

describe("lunarHorizonCurves", () => {
  it.each([-28, -12, -0.4, 0, 0.01, 5, 28])("keeps the Moon on the horizon at declination %s", (latDeg) => {
    const moon = { latDeg, lonDeg: 171 };
    const { moonrise, moonset } = lunarHorizonCurves(moon);
    for (const p of [...moonrise, ...moonset]) {
      expect(Math.abs(altitude(p, moon))).toBeLessThan(1e-6);
    }
  });

  it("puts moonrise where the Moon is in the east and moonset where it is in the west", () => {
    const moon = { latDeg: 18, lonDeg: -40 };
    const { moonrise, moonset } = lunarHorizonCurves(moon);
    const azimuth = (p: LatLonDeg) => geometricMoonAzimuthDeg(p.latDeg, p.lonDeg, moon.latDeg, moon.lonDeg);
    expect(azimuth(moonrise[Math.floor(moonrise.length / 2)]!)).toBeCloseTo(90 - 18, 0);
    expect(azimuth(moonset[Math.floor(moonset.length / 2)]!)).toBeCloseTo(270 + 18, 0);
  });

  it("does not jump across the date line", () => {
    const { moonrise, moonset } = lunarHorizonCurves({ latDeg: 2, lonDeg: 100 });
    for (const curve of [moonrise, moonset]) {
      for (let i = 1; i < curve.length; i += 1) {
        expect(Math.abs(curve[i]!.lonDeg - curve[i - 1]!.lonDeg)).toBeLessThan(10);
      }
    }
  });
});

describe("moonlitNightArea", () => {
  it("covers exactly the places with the Moon up and the Sun below -6°, through a month", () => {
    const start = Date.UTC(2026, 0, 3, 2);
    const wrong: string[] = [];
    let polar = 0;
    for (let hour = 0; hour < 30 * 24; hour += 7) {
      const utcMs = start + hour * 3_600_000;
      const moon = sublunarPoint(utcMs);
      const sun = subsolarPoint(utcMs);
      const area = moonlitNightArea(moon, sun);
      polar += area?.pole ? 1 : 0;
      for (let latDeg = -84; latDeg <= 84; latDeg += 12) {
        for (let lonDeg = -173; lonDeg < 180; lonDeg += 23) {
          const p = { latDeg, lonDeg };
          const moonUp = altitude(p, moon);
          const sunUp = altitude(p, sun);
          if (Math.abs(moonUp) < 0.1 || Math.abs(sunUp + 6) < 0.1) {
            continue;
          }
          const expected = moonUp > 0 && sunUp < -6;
          if ((area !== null && contains(area, p)) !== expected) {
            wrong.push(`${new Date(utcMs).toISOString()} ${latDeg} ${lonDeg}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(polar).toBeGreaterThan(0);
  });

  it("is the whole night at a central full Moon and nothing at new Moon", () => {
    const sun = { latDeg: 10, lonDeg: 0 };
    const full = moonlitNightArea({ latDeg: -10, lonDeg: 180 }, sun);
    expect(full).not.toBeNull();
    for (const p of full!.ring) {
      expect(altitude(p, sun)).toBeCloseTo(-6, 5);
    }
    expect(moonlitNightArea({ latDeg: 9, lonDeg: 1 }, sun)).toBeNull();
  });
});
