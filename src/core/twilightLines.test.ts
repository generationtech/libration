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
import { subsolarPoint } from "./subsolarPoint";
import { oppositeOf, twilightLines } from "./twilightLines";
import { sidesOfCircle } from "./viewingArea";

const RAD = Math.PI / 180;
type At = { lonDeg: number; latDeg: number };
const altitudeDeg = (sun: At, lonDeg: number, latDeg: number): number =>
  Math.asin(
    Math.sin(sun.latDeg * RAD) * Math.sin(latDeg * RAD) +
      Math.cos(sun.latDeg * RAD) * Math.cos(latDeg * RAD) * Math.cos((sun.lonDeg - lonDeg) * RAD),
  ) / RAD;

describe("twilight lines", () => {
  it.each(["2026-03-20T14:40:00Z", "2026-06-21T05:00:00Z", "2026-11-03T23:10:00Z", "2026-12-21T12:00:00Z"])(
    "lie where the Sun is 0, 6, 12, and 18 degrees below the horizon at %s",
    (iso) => {
      const sun = subsolarPoint(Date.parse(iso));
      const lines = twilightLines(sun);
      expect(lines.map(({ belowHorizonDeg }) => belowHorizonDeg)).toEqual([0, 6, 12, 18]);
      for (const { belowHorizonDeg, darker } of lines) {
        const { edge } = darker;
        for (let i = 0; i < edge.length; i += 2) {
          expect(altitudeDeg(sun, edge[i]!, edge[i + 1]!)).toBeCloseTo(-belowHorizonDeg, 5);
        }
      }
    },
  );

  it("have morning in the east of the night and evening in the west", () => {
    const sun = subsolarPoint(Date.parse("2026-06-21T05:00:00Z"));
    const [{ darker }] = twilightLines(sun) as [ReturnType<typeof twilightLines>[number]];
    const { east, west } = sidesOfCircle(darker);
    // The sky turns west, so a little later the Sun is up at a place in the morning.
    const later = { ...sun, lonDeg: sun.lonDeg - 1 };
    for (const [side, sign] of [[east, 1], [west, -1]] as const) {
      for (let i = 2; i < side.length - 2; i += 2) {
        expect(altitudeDeg(later, side[i]!, side[i + 1]!) * sign).toBeGreaterThan(0);
      }
    }
  });

  it("turn in short steps near a pole at an equinox", () => {
    for (const { darker } of twilightLines({ lonDeg: 20, latDeg: 0.05 })) {
      for (let i = 2; i < darker.edge.length; i += 2) {
        expect(Math.abs(darker.edge[i]! - darker.edge[i - 2]!)).toBeLessThan(8);
      }
    }
  });
});

it("finds the opposite place within ±180°", () => {
  expect(oppositeOf({ lonDeg: 30, latDeg: -5 })).toEqual({ lonDeg: -150, latDeg: 5 });
  expect(oppositeOf({ lonDeg: -30, latDeg: 5 })).toEqual({ lonDeg: 150, latDeg: -5 });
});
