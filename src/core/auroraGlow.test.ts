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
import { auroraGlow, type AuroraGlow } from "./auroraGlow";
import { subsolarPoint } from "./subsolarPoint";
import { WORLD_GRID_COLUMNS, WORLD_GRID_ROWS, worldGridIndex, type WorldGrid } from "./worldGrid";

function ringsOf(chance: number): WorldGrid {
  const values = new Uint8Array(WORLD_GRID_COLUMNS * WORLD_GRID_ROWS);
  for (let lon = -180; lon < 180; lon += 1) {
    for (const lat of [-68, -67, -66, -65, 65, 66, 67, 68]) {
      values[worldGridIndex(lon, lat)] = chance;
    }
  }
  return { values };
}

function pixelAt({ widthPx, heightPx, rgba }: AuroraGlow, lonDeg: number, latDeg: number): number[] {
  const x = Math.floor(((lonDeg + 180) / 360) * widthPx);
  const y = Math.floor(((90 - latDeg) / 180) * heightPx);
  const at = (y * widthPx + x) * 4;
  return [...rgba.subarray(at, at + 4)];
}

const alphaAt = (glow: AuroraGlow, lonDeg: number, latDeg: number) =>
  pixelAt(glow, lonDeg, latDeg)[3]!;

const EQUINOX_SUN = { lonDeg: 0, latDeg: 0 };

describe("auroraGlow", () => {
  it("glows around both poles on the side turned away from the Sun, and only there", () => {
    const glow = auroraGlow(ringsOf(30), EQUINOX_SUN);
    for (const lat of [66.5, -66.5]) {
      expect(alphaAt(glow, 179.9, lat)).toBeGreaterThan(100);
      expect(alphaAt(glow, -179.9, lat)).toBeGreaterThan(100);
      expect(alphaAt(glow, 0, lat)).toBe(0);
      expect(alphaAt(glow, 89, lat)).toBe(0);
    }
    expect(alphaAt(glow, 179, 40)).toBe(0);
  });

  it("moves with the Sun", () => {
    const grid = ringsOf(30);
    const morning = auroraGlow(grid, { lonDeg: 90, latDeg: 0 });
    const evening = auroraGlow(grid, { lonDeg: -90, latDeg: 0 });
    expect(alphaAt(morning, -90, 66.5)).toBeGreaterThan(100);
    expect(alphaAt(morning, 90, 66.5)).toBe(0);
    expect(alphaAt(evening, -90, 66.5)).toBe(0);
    expect(alphaAt(evening, 90, 66.5)).toBeGreaterThan(100);
  });

  it("leaves out the pole that has the Sun all day", () => {
    const glow = auroraGlow(ringsOf(30), subsolarPoint(Date.UTC(2026, 5, 21)));
    for (let lon = -179; lon < 180; lon += 20) {
      expect(alphaAt(glow, lon, 66.5)).toBe(0);
    }
    expect(alphaAt(glow, 0, -66.5)).toBeGreaterThan(100);
  });

  it("is brighter where an aurora is likelier, and no longer green where it is near certain", () => {
    const [slight, likely, certain] = [5, 30, 90].map((chance) =>
      pixelAt(auroraGlow(ringsOf(chance), EQUINOX_SUN), 179, 66.5),
    ) as [number[], number[], number[]];
    expect(slight[3]).toBeGreaterThan(20);
    expect(likely[3]).toBeGreaterThan(slight[3]!);
    expect(certain[3]).toBeGreaterThan(likely[3]!);
    expect(likely[1]).toBeGreaterThan(likely[0]!);
    expect(certain[0]).toBeGreaterThan(certain[1]!);
  });

  it("has no seam at 180°", () => {
    const glow = auroraGlow(ringsOf(30), EQUINOX_SUN);
    expect(Math.abs(alphaAt(glow, -179.9, 66.5) - alphaAt(glow, 179.9, 66.5))).toBeLessThanOrEqual(1);
  });
});
