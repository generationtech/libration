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
import type { NumberField } from "../core/numberField";
import { buildAirPressureScenario } from "../dev/weatherScenario";
import { isobarsOf, pressureCentersOf } from "./airPressureMap";

/** One number for each degree: 1013 hPa, but for a hollow or hill with its slopes. */
function fieldWith(lon: number, lat: number, deepest: number, radiusDeg: number): NumberField {
  const values = Int16Array.from({ length: 360 * 181 }, (_, i) => {
    const away = Math.hypot((i % 360) - 180 - lon, 90 - Math.floor(i / 360) - lat);
    return Math.round(10 * (1013 + (deepest - 1013) * Math.exp(-((away / radiusDeg) ** 2))));
  });
  return { width: 360, height: 181, step: 0.1, values };
}

describe("the map of air pressure", () => {
  it("has a line for every four hectopascals around a low, and its middle", () => {
    const field = fieldWith(-30, 50, 968, 12);
    expect(isobarsOf(field).map(({ hPa }) => hPa)).toEqual([
      972, 976, 980, 984, 988, 992, 996, 1000, 1004, 1008, 1012,
    ]);
    expect(isobarsOf(field).every(({ lines }) => lines.length === 1)).toBe(true);
    expect(pressureCentersOf(field)[0]).toEqual({ kind: "low", lonDeg: -30, latDeg: 50, hPa: 968 });
  });

  it("tells how deep a small storm is, though the lines are evened out", () => {
    const [storm] = pressureCentersOf(fieldWith(130, 18, 940, 2.5));
    expect(storm).toEqual({ kind: "low", lonDeg: 130, latDeg: 18, hPa: 940 });
  });

  it("leaves out what is less than a line deep, and specks", () => {
    const field = fieldWith(0, 0, 1010, 8);
    expect(pressureCentersOf(field)).toEqual([]);
    expect(isobarsOf(fieldWith(0, 0, 1011.9, 2))).toEqual([]);
  });

  it("finds the great highs and lows of a real day, the most unusual first", () => {
    const { centers } = buildAirPressureScenario();
    expect(centers.length).toBeGreaterThan(20);
    expect(centers.length).toBeLessThan(40);
    const near = (kind: string, lonDeg: number, latDeg: number) =>
      centers.find(
        (center) =>
          center.kind === kind &&
          Math.hypot(center.lonDeg - lonDeg, center.latDeg - latDeg) < 5,
      )?.hPa;
    // Over Mongolia, east of Japan, and over the North Sea.
    expect(near("high", 92, 50)).toBeGreaterThan(1055);
    expect(near("low", 154, 46)).toBeLessThan(960);
    expect(near("low", 6, 52)).toBeLessThan(980);
    const unusual = centers.map(({ hPa }) => Math.abs(hPa - 1013));
    expect(unusual).toEqual([...unusual].sort((a, b) => b - a));
  });
});
