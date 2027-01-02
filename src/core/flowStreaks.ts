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
 * Short paths along which something moves, such as the wind, each through a place that never changes.
 * When it turns or picks up, they bend and grow where they are, so the map does not flicker as time runs.
 *
 * The places lie in the cells of a grid, one in each, off its middle by chance. A finer grid, for a
 * closer look, keeps the places of the coarser one and adds its own between them.
 */

import { fieldValueAt } from "./numberField";
import { FLOW_STEPS, type FlowField, type FlowKind } from "./flow";

/** Steps from the start of a path to its end. */
export const STREAK_STEPS = 8;
/** Numbers for each path: the longitude and latitude of every point. Longitudes go on past 180°. */
export const STREAK_NUMBERS = (STREAK_STEPS + 1) * 2;

/** The paths of one square of the grid. */
export type StreakBlock = Readonly<{
  /** From the slowest to the fastest. */
  points: Float32Array;
  /** For each path, where in its run it is when the others are at their start: 0 to 1. */
  phases: Float32Array;
  /** For each step of the colors, the number of the first path after it. */
  stepEnds: readonly number[];
}>;

/** How long a path is, in cells of the grid, by the speed in meters per second. */
const LENGTHS: Readonly<Record<FlowKind, Readonly<{ base: number; perMs: number; most: number }>>> = {
  wind: { base: 0.9, perMs: 0.13, most: 4.5 },
  jetStream: { base: 0.8, perMs: 0.06, most: 6.5 },
  waves: { base: 1, perMs: 0.35, most: 4 },
  seaCurrents: { base: 1, perMs: 3.2, most: 6 },
};

/**
 * Along each side of a cell, how many places are looked at for the fastest. The great currents of the
 * sea are narrower than a cell of the whole world, and places by chance would miss them. They hardly
 * move from day to day, so neither do their arrows.
 */
const LOOKED_AT: Readonly<Partial<Record<FlowKind, number>>> = { seaCurrents: 6 };

/** What keeps off land, where its field is exactly 0. The wind is so only by chance, and blows on. */
const AT_SEA: ReadonlySet<FlowKind> = new Set(["waves", "seaCurrents"]);

/** How far a place may be off the middle of its cell, as a share of the cell. */
const OFF_MIDDLE = 0.36;
/** Nearer to a pole the map is stretched too far to show a direction. */
const LAST_LATITUDE_DEG = 88;
const DEG = Math.PI / 180;

/** The side of a block in degrees. There are twice as many at each level. */
export const blockSizeDeg = (level: number): number => 360 / 2 ** level;

/** As far as a path reaches out of its block. */
export const streakReachDeg = (kind: FlowKind, level: number, cells: number): number =>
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

/** The place where it flows fastest of some that are spread evenly over a cell. */
function fastestIn(
  flow: FlowField,
  place: Place,
  cellDeg: number,
  column: number,
  row: number,
  across: number,
): Place {
  let fastest = place;
  let fastestMs = 0;
  for (let i = 0; i < across * across; i++) {
    const lonDeg = (column + ((i % across) + 0.5) / across) * cellDeg - 180;
    const latDeg = 90 - (row + (Math.floor(i / across) + 0.5) / across) * cellDeg;
    const speedMs = Math.hypot(
      fieldValueAt(flow.east, lonDeg, latDeg),
      fieldValueAt(flow.north, lonDeg, latDeg),
    );
    if (speedMs <= fastestMs) continue;
    fastest = { ...place, lonDeg, latDeg };
    fastestMs = speedMs;
  }
  return fastest;
}

/** The paths of a block: `cells` by `cells` of them, fewer where it moves too slowly. */
export function streaksIn(
  kind: FlowKind,
  flow: FlowField,
  at: Readonly<{ level: number; cells: number; column: number; row: number }>,
): StreakBlock {
  const { level, cells } = at;
  const steps = FLOW_STEPS[kind];
  const { base, perMs, most } = LENGTHS[kind];
  const lookedAt = LOOKED_AT[kind];
  const cellDeg = blockSizeDeg(level) / cells;
  const found: { place: Place; speedMs: number; path: Float32Array }[] = [];
  for (let row = at.row * cells; row < (at.row + 1) * cells; row++) {
    for (let column = at.column * cells; column < (at.column + 1) * cells; column++) {
      const byChance = placeIn(level, cells, column, row);
      const place = lookedAt ? fastestIn(flow, byChance, cellDeg, column, row, lookedAt) : byChance;
      if (Math.abs(place.latDeg) > LAST_LATITUDE_DEG) continue;
      const u = fieldValueAt(flow.east, place.lonDeg, place.latDeg);
      const v = fieldValueAt(flow.north, place.lonDeg, place.latDeg);
      const speedMs = Math.hypot(u, v);
      if (speedMs < steps[0]!.fromMs) continue;
      const lengthDeg = Math.min(most, base + perMs * speedMs) * cellDeg;
      const path = pathFrom(flow, place, lengthDeg, AT_SEA.has(kind));
      if (path) found.push({ place, speedMs, path });
    }
  }
  found.sort((a, b) => a.speedMs - b.speedMs);
  const points = new Float32Array(found.length * STREAK_NUMBERS);
  found.forEach(({ path }, i) => points.set(path, i * STREAK_NUMBERS));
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

/** How often a path that ends on land is tried at half the length. */
const SHORTENED = 3;

/** The path through a place, shorter where it may not reach land but would. Null where there is no room for one. */
function pathFrom(
  flow: FlowField,
  place: Place,
  lengthDeg: number,
  isAtSea: boolean,
): Float32Array | null {
  const path = new Float32Array(STREAK_NUMBERS);
  if (!isAtSea) {
    trace(flow, place, lengthDeg, path);
    return path;
  }
  if (isLand(flow, place.lonDeg, place.latDeg)) return null;
  for (let i = 0; i <= SHORTENED; i++) {
    trace(flow, place, lengthDeg / 2 ** i, path);
    if (!touchesLand(flow, path)) return path;
  }
  return null;
}

/** Follows the flow half the length back and half forward, in steps that are equally long on the map. */
function trace(flow: FlowField, { lonDeg, latDeg }: Place, lengthDeg: number, out: Float32Array): void {
  const middle = STREAK_STEPS / 2;
  const stepDeg = lengthDeg / STREAK_STEPS;
  out[middle * 2] = lonDeg;
  out[middle * 2 + 1] = latDeg;
  for (const way of [-1, 1]) {
    let lon = lonDeg;
    let lat = latDeg;
    for (let i = 1; i <= middle; i++) {
      // The direction half a step on is that of the whole step.
      const [x, y] = directionAt(flow, lon, lat);
      const half = (way * stepDeg) / 2;
      const [dx, dy] = directionAt(flow, lon + x * half, lat + y * half);
      lon += dx * way * stepDeg;
      lat += dy * way * stepDeg;
      out[(middle + way * i) * 2] = lon;
      out[(middle + way * i) * 2 + 1] = lat;
    }
  }
}

function touchesLand(flow: FlowField, path: Float32Array): boolean {
  for (let i = 0; i < STREAK_NUMBERS; i += 2) if (isLand(flow, path[i]!, path[i + 1]!)) return true;
  return false;
}

/** Whether nothing flows at the nearest place of the grid. */
function isLand({ east, north }: FlowField, lonDeg: number, latDeg: number): boolean {
  const { width, height } = east;
  const column = Math.round(((lonDeg + 180) / 360) * width);
  const row = Math.max(0, Math.min(height - 1, Math.round(((90 - latDeg) / 180) * (height - 1))));
  const at = row * width + (((column % width) + width) % width);
  return east.values[at] === 0 && north.values[at] === 0;
}

/** Where it goes on the map, which shows a degree east as long as one north everywhere. */
function directionAt(flow: FlowField, lonDeg: number, latDeg: number): readonly [number, number] {
  const shrunk = Math.max(0.01, Math.cos(latDeg * DEG));
  const x = fieldValueAt(flow.east, lonDeg, latDeg) / shrunk;
  const y = fieldValueAt(flow.north, lonDeg, latDeg);
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}
