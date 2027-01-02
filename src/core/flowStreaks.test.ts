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
import type { NumberField } from "./numberField";
import { FLOW_STEPS, type FlowField } from "./flow";
import {
  blockSizeDeg,
  STREAK_NUMBERS,
  STREAK_STEPS,
  streakReachDeg,
  streaksIn,
  type StreakBlock,
} from "./flowStreaks";

const WIDTH = 72;
const HEIGHT = 37;
const fieldOf = (msAt: (lonDeg: number, latDeg: number) => number): NumberField => ({
  width: WIDTH,
  height: HEIGHT,
  step: 0.01,
  values: Int16Array.from({ length: WIDTH * HEIGHT }, (_, i) =>
    Math.round(msAt((i % WIDTH) * 5 - 180, 90 - Math.floor(i / WIDTH) * 5) * 100),
  ),
});
const steady = (east: number, north: number): FlowField => ({
  east: fieldOf(() => east),
  north: fieldOf(() => north),
});
const AT = { level: 3, cells: 8, column: 4, row: 1 };
const CELL_DEG = blockSizeDeg(AT.level) / AT.cells;

const pathsOf = ({ points }: StreakBlock) =>
  Array.from({ length: points.length / STREAK_NUMBERS }, (_, i) =>
    Array.from({ length: STREAK_STEPS + 1 }, (__, step) => {
      const p = i * STREAK_NUMBERS + step * 2;
      return [points[p]!, points[p + 1]!] as const;
    }),
  );
/** Where the paths are made through, in an order that the wind has no part in. */
const placesOf = (block: StreakBlock) =>
  pathsOf(block)
    .map((path) => path[STREAK_STEPS / 2]!.map((deg) => deg.toFixed(3)).join())
    .sort();
const lengthOf = (path: readonly (readonly [number, number])[]) =>
  path.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - path[i]![0], y - path[i]![1]), 0);

describe("the paths of the wind", () => {
  it("lie one in each cell, and stay there when the wind turns or picks up", () => {
    const places = placesOf(streaksIn("wind", steady(5, 0), AT));
    expect(places).toHaveLength(64);
    const cells = places.map((place) => {
      const [lon, lat] = place.split(",").map(Number) as [number, number];
      return `${Math.floor((lon + 180) / CELL_DEG)},${Math.floor((90 - lat) / CELL_DEG)}`;
    });
    expect(new Set(cells).size).toBe(64);
    expect(placesOf(streaksIn("wind", steady(-3, 20), AT))).toEqual(places);
  });

  it("are all still there on the finer grid of a closer look", () => {
    const coarse = placesOf(streaksIn("wind", steady(5, 0), AT));
    const fine = [0, 1].flatMap((right) =>
      [0, 1].flatMap((down) =>
        placesOf(
          streaksIn("wind", steady(5, 0), { level: 4, cells: 8, column: 8 + right, row: 2 + down }),
        ),
      ),
    );
    expect(fine).toHaveLength(256);
    expect(coarse.filter((place) => !fine.includes(place))).toEqual([]);
  });

  it("run with the wind, farther where it is stronger, but not without end", () => {
    const lengthAt = (ms: number) => {
      const [first] = pathsOf(streaksIn("wind", steady(0, ms), AT));
      expect(first![STREAK_STEPS]![1]).toBeGreaterThan(first![0]![1]);
      expect(first![STREAK_STEPS]![0]).toBeCloseTo(first![0]![0], 3);
      return lengthOf(first!);
    };
    expect(lengthAt(10)).toBeGreaterThan(lengthAt(5) * 1.3);
    expect(lengthAt(90)).toBeCloseTo(streakReachDeg("wind", AT.level, AT.cells), 2);
  });

  it("bend with a wind that turns around a low", () => {
    const [lon0, lat0] = [22.5, 22.5];
    const wind = {
      east: fieldOf((_, lat) => (lat0 - lat) * 2),
      north: fieldOf((lon) => (lon - lon0) * 2),
    };
    const distances = (path: readonly (readonly [number, number])[]) =>
      path.map(([lon, lat]) => Math.hypot((lon - lon0) * Math.cos((lat0 * Math.PI) / 180), lat - lat0));
    for (const path of pathsOf(streaksIn("wind", wind, AT))) {
      const all = distances(path);
      if (Math.min(...all) < 8) continue;
      expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.25);
    }
  });

  it("are sorted from the slowest to the fastest, by the steps of the colors", () => {
    const wind = { east: fieldOf((lon) => lon / 2), north: fieldOf(() => 0) };
    const block = streaksIn("wind", wind, AT);
    const steps = FLOW_STEPS.wind;
    const speeds = pathsOf(block).map((path) => path[STREAK_STEPS / 2]![0] / 2);
    expect(speeds.length).toBeGreaterThan(40);
    speeds.forEach((ms, i) => {
      const step = block.stepEnds.findIndex((end) => i < end);
      expect(ms).toBeGreaterThanOrEqual(steps[step]!.fromMs - 0.02);
      expect(ms).toBeLessThan((steps[step + 1]?.fromMs ?? Infinity) + 0.02);
    });
    expect(block.stepEnds[steps.length - 1]).toBe(speeds.length);
  });

  it("are missing where there is no wind, or no jet stream", () => {
    expect(streaksIn("wind", steady(0.5, 0), AT).phases).toHaveLength(0);
    expect(streaksIn("jetStream", steady(25, 0), AT).stepEnds).toEqual([0, 0, 0, 0, 0, 0]);
    expect(streaksIn("jetStream", steady(40, 0), AT).phases).toHaveLength(64);
  });
});
