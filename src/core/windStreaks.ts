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

/**
 * Short paths along which the wind blows, each through a place that never changes. When the wind turns
 * or picks up, they bend and grow where they are, so the map does not flicker as time runs.
 *
 * The places lie in the cells of a grid, one in each, off its middle by chance. A finer grid, for a
 * closer look, keeps the places of the coarser one and adds its own between them.
 */

import { fieldValueAt } from "./numberField";
import { WIND_STEPS, type WindField, type WindKind } from "./wind";

/** Steps from the start of a path to its end. */
export const STREAK_STEPS = 8;
/** Numbers for each path: the longitude and latitude of every point. Longitudes go on past 180°. */
export const STREAK_NUMBERS = (STREAK_STEPS + 1) * 2;

/** The paths of one square of the grid. */
export type StreakBlock = Readonly<{
  /** From the slowest wind to the fastest. */
  points: Float32Array;
  /** For each path, where in its run it is when the others are at their start: 0 to 1. */
  phases: Float32Array;
  /** For each step of the colors, the number of the first path after it. */
  stepEnds: readonly number[];
}>;

/** How long a path is, in cells of the grid, by the speed in meters per second. */
const LENGTHS: Readonly<Record<WindKind, Readonly<{ base: number; perMs: number; most: number }>>> = {
  wind: { base: 0.9, perMs: 0.13, most: 4.5 },
  jetStream: { base: 0.8, perMs: 0.06, most: 6.5 },
};

/** How far a place may be off the middle of its cell, as a share of the cell. */
const OFF_MIDDLE = 0.36;
/** Nearer to a pole the map is stretched too far to show a direction. */
const LAST_LATITUDE_DEG = 88;
const DEG = Math.PI / 180;

/** The side of a block in degrees. There are twice as many at each level. */
export const blockSizeDeg = (level: number): number => 360 / 2 ** level;

/** As far as a path reaches out of its block. */
export const streakReachDeg = (kind: WindKind, level: number, cells: number): number =>
  (LENGTHS[kind].most * blockSizeDeg(level)) / cells;

/** A number from 0 to 1 that is always the same for the same place, but otherwise by chance. */
function chance(level: number, column: number, row: number, salt: number): number {
  let h = Math.imul(level + 1, 0x9e3779b1) ^ Math.imul(column + 1, 0x85ebca6b);
  h ^= Math.imul(row + 1, 0xc2b2ae35) ^ Math.imul(salt + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

type Place = Readonly<{ lonDeg: number; latDeg: number; phase: number }>;

/** The place in a cell: that of the coarser grid if it lies there, or one of its own. */
function placeIn(level: number, cells: number, column: number, row: number): Place {
  const sizeDeg = blockSizeDeg(level) / cells;
  const westDeg = column * sizeDeg - 180;
  const northDeg = 90 - row * sizeDeg;
  if (level > 1) {
    const coarser = placeIn(level - 1, cells, column >> 1, row >> 1);
    const across = (coarser.lonDeg - westDeg) / sizeDeg;
    const down = (northDeg - coarser.latDeg) / sizeDeg;
    if (across >= 0 && across < 1 && down >= 0 && down < 1) return coarser;
  }
  const off = (salt: number) => 0.5 + (chance(level, column, row, salt) - 0.5) * 2 * OFF_MIDDLE;
  return {
    lonDeg: westDeg + off(0) * sizeDeg,
    latDeg: northDeg - off(1) * sizeDeg,
    phase: chance(level, column, row, 2),
  };
}

/** The paths of a block: `cells` by `cells` of them, fewer where there is not enough wind. */
export function streaksIn(
  kind: WindKind,
  wind: WindField,
  at: Readonly<{ level: number; cells: number; column: number; row: number }>,
): StreakBlock {
  const { level, cells } = at;
  const steps = WIND_STEPS[kind];
  const { base, perMs, most } = LENGTHS[kind];
  const cellDeg = blockSizeDeg(level) / cells;
  const found: { place: Place; speedMs: number }[] = [];
  for (let row = at.row * cells; row < (at.row + 1) * cells; row++) {
    for (let column = at.column * cells; column < (at.column + 1) * cells; column++) {
      const place = placeIn(level, cells, column, row);
      if (Math.abs(place.latDeg) > LAST_LATITUDE_DEG) continue;
      const u = fieldValueAt(wind.east, place.lonDeg, place.latDeg);
      const v = fieldValueAt(wind.north, place.lonDeg, place.latDeg);
      const speedMs = Math.hypot(u, v);
      if (speedMs >= steps[0]!.fromMs) found.push({ place, speedMs });
    }
  }
  found.sort((a, b) => a.speedMs - b.speedMs);
  const points = new Float32Array(found.length * STREAK_NUMBERS);
  found.forEach(({ place, speedMs }, i) => {
    const lengthDeg = Math.min(most, base + perMs * speedMs) * cellDeg;
    trace(wind, place, lengthDeg, points.subarray(i * STREAK_NUMBERS, (i + 1) * STREAK_NUMBERS));
  });
  return {
    points,
    phases: Float32Array.from(found, ({ place }) => place.phase),
    stepEnds: steps.map((_, i) => {
      const next = steps[i + 1];
      const end = next ? found.findIndex(({ speedMs }) => speedMs >= next.fromMs) : -1;
      return end < 0 ? found.length : end;
    }),
  };
}

/** Follows the wind half the length back and half forward, in steps that are equally long on the map. */
function trace(wind: WindField, { lonDeg, latDeg }: Place, lengthDeg: number, out: Float32Array): void {
  const middle = STREAK_STEPS / 2;
  const stepDeg = lengthDeg / STREAK_STEPS;
  out[middle * 2] = lonDeg;
  out[middle * 2 + 1] = latDeg;
  for (const way of [-1, 1]) {
    let lon = lonDeg;
    let lat = latDeg;
    for (let i = 1; i <= middle; i++) {
      // The direction half a step on is that of the whole step.
      const [x, y] = directionAt(wind, lon, lat);
      const half = (way * stepDeg) / 2;
      const [dx, dy] = directionAt(wind, lon + x * half, lat + y * half);
      lon += dx * way * stepDeg;
      lat += dy * way * stepDeg;
      out[(middle + way * i) * 2] = lon;
      out[(middle + way * i) * 2 + 1] = lat;
    }
  }
}

/** Where the wind blows to on the map, which shows a degree east as long as one north everywhere. */
function directionAt(wind: WindField, lonDeg: number, latDeg: number): readonly [number, number] {
  const shrunk = Math.max(0.01, Math.cos(latDeg * DEG));
  const x = fieldValueAt(wind.east, lonDeg, latDeg) / shrunk;
  const y = fieldValueAt(wind.north, lonDeg, latDeg);
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}
