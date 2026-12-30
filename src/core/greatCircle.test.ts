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
import { distanceKm, greatCircleLonLat, initialBearingDeg, oppositePoint } from "./greatCircle";

const NEW_YORK = { lonDeg: -74.006, latDeg: 40.7128 };
const TOKYO = { lonDeg: 139.6503, latDeg: 35.6762 };
const pairs = (points: Float32Array) =>
  Array.from({ length: points.length / 2 }, (_, i) => [points[i * 2]!, points[i * 2 + 1]!] as const);

describe("great circles", () => {
  it("go north from New York to Tokyo, on past 180° without a jump", () => {
    expect(distanceKm(NEW_YORK, TOKYO)).toBeCloseTo(10850, -2);
    expect(initialBearingDeg(NEW_YORK, TOKYO)).toBeCloseTo(333, 0);
    const way = pairs(greatCircleLonLat([NEW_YORK, TOKYO]));
    expect(Math.max(...way.map(([, lat]) => lat))).toBeCloseTo(69.9, 0);
    expect(way[way.length - 1]![0]).toBeCloseTo(139.65 - 360, 1);
    expect(Math.max(...way.slice(1).map(([lon], i) => Math.abs(lon - way[i]![0])))).toBeLessThan(3);
  });

  it("have steps of even length that add up to the distance", () => {
    const way = pairs(greatCircleLonLat([NEW_YORK, TOKYO])).map(([lonDeg, latDeg]) => ({ lonDeg, latDeg }));
    const steps = way.slice(1).map((to, i) => distanceKm(way[i]!, to));
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.1);
    expect(steps.reduce((sum, km) => sum + km, 0)).toBeCloseTo(distanceKm(NEW_YORK, TOKYO), 0);
  });

  it("go by the north pole to the point opposite, whichever way is as short", () => {
    const from = { lonDeg: 10, latDeg: 50 };
    const to = oppositePoint(from);
    expect(to).toEqual({ lonDeg: -170, latDeg: -50 });
    expect(oppositePoint(to)).toEqual(from);
    const way = pairs(greatCircleLonLat([from, to]));
    expect(Math.max(...way.map(([, lat]) => lat))).toBeGreaterThan(89.4);
  });

  it("are one line through every stop", () => {
    const way = pairs(greatCircleLonLat([NEW_YORK, TOKYO, NEW_YORK]));
    expect(way[way.length - 1]![0]).toBeCloseTo(NEW_YORK.lonDeg, 3);
    expect(greatCircleLonLat([NEW_YORK, NEW_YORK])).toHaveLength(4);
  });
});
