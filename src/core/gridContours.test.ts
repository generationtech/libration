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
import { gridContours } from "./gridContours";
import type { SmoothGrid } from "./smoothGrid";

/** A number every five degrees. */
const grid = (valueAt: (lonDeg: number, latDeg: number) => number): SmoothGrid => ({
  width: 72,
  height: 37,
  values: Float32Array.from({ length: 72 * 37 }, (_, i) =>
    valueAt((i % 72) * 5 - 180, 90 - Math.floor(i / 72) * 5),
  ),
});
const pointsOf = (line: Float32Array) =>
  Array.from({ length: line.length / 2 }, (_, i) => [line[i * 2]!, line[i * 2 + 1]!] as const);
const offset = (lonDeg: number, from: number) => ((lonDeg - from + 540) % 360) - 180;
const hillAt = (lon: number, lat: number) =>
  grid((lonDeg, latDeg) => 100 - Math.hypot(offset(lonDeg, lon), latDeg - lat));

describe("lines of equal numbers", () => {
  it("go around a hill once, as far from its top as the number says, and close", () => {
    const lines = gridContours(hillAt(20, 10), 80);
    expect(lines).toHaveLength(1);
    const points = pointsOf(lines[0]!);
    expect(points[0]).toEqual(points[points.length - 1]);
    for (const [lonDeg, latDeg] of points) {
      expect(Math.abs(Math.hypot(lonDeg - 20, latDeg - 10) - 20)).toBeLessThan(0.5);
    }
  });

  it("go on past 180° without a jump", () => {
    const lines = gridContours(hillAt(178, 0), 70);
    expect(lines).toHaveLength(1);
    const points = pointsOf(lines[0]!);
    expect(points[0]).toEqual(points[points.length - 1]);
    points.slice(1).forEach(([lonDeg], i) => {
      expect(Math.abs(lonDeg - points[i]![0])).toBeLessThan(6);
    });
  });

  it("go all the way around the globe, and end 360° from their start", () => {
    const lines = gridContours(grid((_, latDeg) => latDeg), 42);
    expect(lines).toHaveLength(1);
    const points = pointsOf(lines[0]!);
    expect(Math.abs(points[points.length - 1]![0] - points[0]![0])).toBe(360);
    expect(points.every(([, latDeg]) => Math.abs(latDeg - 42) < 1e-4)).toBe(true);
  });

  it("run from pole to pole where the numbers change from west to east", () => {
    const lines = gridContours(grid((lonDeg) => Math.cos((lonDeg * Math.PI) / 180)), 0.01);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      const points = pointsOf(line);
      expect(Math.abs(points[0]![1])).toBe(90);
      expect(points[points.length - 1]![1]).toBe(-points[0]![1]);
    }
  });

  it("use up every crossing where two hills meet corner to corner", () => {
    const checkers = grid((lonDeg, latDeg) => ((lonDeg + latDeg) / 5) % 2 === 0 ? 1 : 0);
    for (const level of [0.4, 0.6]) {
      const points = gridContours(checkers, level).reduce((sum, line) => sum + line.length / 2, 0);
      expect(points).toBeGreaterThan(72 * 36);
    }
  });

  it("are none where no number is as high", () => {
    expect(gridContours(hillAt(0, 0), 101)).toEqual([]);
  });
});
