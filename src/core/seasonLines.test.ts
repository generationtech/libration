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
import { seasonLines } from "./seasonLines";

const TILT = 23.44;
const northmost = (points: Float64Array) => points.reduce((top, v, i) => (i % 2 ? Math.max(top, v) : top), -90);

describe("season lines", () => {
  it("reach the polar circles at the solstices and both poles at the equinoxes", () => {
    const lines = seasonLines({ lonDeg: 10, latDeg: 12 }, TILT);
    const top = (id: string) => northmost(lines.find((line) => line.id === id)!.sunset);
    expect(top("juneSolstice")).toBeCloseTo(90 - TILT, 5);
    expect(top("decemberSolstice")).toBeCloseTo(90 - TILT, 5);
    expect(top("equinoxes")).toBe(90);
    expect(top("today")).toBeCloseTo(78, 5);
  });

  it("all cross the equator 90° from the Sun, which sets in the east of it", () => {
    for (const { sunrise, sunset } of seasonLines({ lonDeg: 10, latDeg: 12 }, TILT)) {
      for (const [points, at] of [[sunrise, -80], [sunset, 100]] as const) {
        const lons: number[] = [];
        for (let i = 0; i < points.length - 2; i += 2) {
          const [a, b] = [points[i + 1]!, points[i + 3]!];
          if (a > 0 !== b > 0) lons.push(points[i]! + ((points[i + 2]! - points[i]!) * a) / (a - b));
        }
        expect(lons).toHaveLength(1);
        expect(Math.abs((((lons[0]! - at + 180) % 360) + 360) % 360 - 180)).toBeLessThan(0.1);
      }
    }
  });

  it("gives one name to two lines that are almost the same", () => {
    const names = (latDeg: number) =>
      seasonLines({ lonDeg: 0, latDeg }, TILT).flatMap(({ name }) => (name ? [name] : []));
    expect(names(12)).toEqual(["June solstice", "December solstice", "Equinoxes", "Today"]);
    expect(names(-23)).toEqual(["June solstice", "Equinoxes", "Today, near the December solstice"]);
    expect(names(0)).toEqual(["June solstice", "December solstice", "Today, near an equinox"]);
  });
});
