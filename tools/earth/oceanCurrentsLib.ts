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

/** Turns the mean flow of the sea surface into lines for the map. */

import type { MapLabel } from "../../src/core/mapLine";
import type { EarthLine } from "./earthMapFile";

/** Values on a grid, one row of longitudes after another from the south. NaN where there is no sea. */
export type SeaGrid = {
  readonly columns: number;
  readonly rows: number;
  /** Between neighbors, in both directions. */
  readonly cellDeg: number;
  readonly west: number;
  readonly south: number;
  readonly values: Float64Array;
};

export type Flow = {
  /** Eastward and northward, in m/s. */
  readonly east: SeaGrid;
  readonly north: SeaGrid;
  /** How much warmer the water is than the sea is at its latitude, in °C. */
  readonly warmth: SeaGrid;
};

const SMOOTHING_CELLS = 3;
const WARMTH_SMOOTHING_CELLS = 6;
/** Slower water is left out: its direction is little more than chance. */
const MIN_SPEED = 0.035;
const STRONG_SPEED = 0.25;
const STEP_DEG = 0.25;
/** Lines start this far from others and stop at `CLOSE` of that. */
const SPACING_DEG = 3.6;
const CLOSE = 0.55;
const MIN_LENGTH_DEG = 8;
const MAX_LENGTH_DEG = 200;
const WARM_FROM_C = 0.8;
/** A change of kind shorter than this is not shown. */
const MIN_RUN_DEG = 5;

export function createFlow(east: SeaGrid, north: SeaGrid, temperature: SeaGrid, count: SeaGrid): Flow {
  const weights = count.values.map((n) => (n > 0 ? Math.min(n, 100) : 0));
  return {
    east: smoothed(east, weights, SMOOTHING_CELLS),
    north: smoothed(north, weights, SMOOTHING_CELLS),
    warmth: smoothed(overMeanOfLatitude(temperature), weights, WARMTH_SMOOTHING_CELLS),
  };
}

function overMeanOfLatitude(grid: SeaGrid): SeaGrid {
  const values = grid.values.slice();
  for (let start = 0; start < values.length; start += grid.columns) {
    const row = values.subarray(start, start + grid.columns);
    const known = row.filter(Number.isFinite);
    const mean = known.reduce((sum, value) => sum + value, 0) / known.length;
    row.forEach((value, i) => (row[i] = value - mean));
  }
  return { ...grid, values };
}

/** A weighted mean of the sea around, which leaves land as it is. */
function smoothed(grid: SeaGrid, weights: Float64Array, sigmaCells: number): SeaGrid {
  const { columns, rows, values } = grid;
  const reach = Math.ceil(sigmaCells * 2.5);
  const kernel = Array.from({ length: 2 * reach + 1 }, (_, i) =>
    Math.exp(-(((i - reach) / sigmaCells) ** 2) / 2),
  );
  const blur = (from: Float64Array): Float64Array => {
    const across = new Float64Array(from.length);
    const both = new Float64Array(from.length);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        for (let k = -reach; k <= reach; k++) {
          across[y * columns + x]! +=
            kernel[k + reach]! * from[y * columns + ((x + k + columns) % columns)]!;
        }
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let k = Math.max(-reach, -y); k <= Math.min(reach, rows - 1 - y); k++) {
        for (let x = 0; x < columns; x++) {
          both[y * columns + x]! += kernel[k + reach]! * across[(y + k) * columns + x]!;
        }
      }
    }
    return both;
  };
  const isKnown = values.map((value, i) => (Number.isFinite(value) && weights[i]! > 0 ? 1 : 0));
  const total = blur(values.map((value, i) => (isKnown[i] ? value * weights[i]! : 0)));
  const weight = blur(weights.map((w, i) => (isKnown[i] ? w : 0)));
  return { ...grid, values: total.map((sum, i) => (isKnown[i] ? sum / weight[i]! : NaN)) };
}

/** Between the four cells around. NaN next to land. */
export function valueAt(grid: SeaGrid, lonDeg: number, latDeg: number): number {
  const { columns, rows, values } = grid;
  const x = (((lonDeg - grid.west) / grid.cellDeg) % columns + columns) % columns;
  const y = (latDeg - grid.south) / grid.cellDeg;
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  if (y0 < 0 || y0 + 1 >= rows) {
    return NaN;
  }
  const [fx, fy] = [x - x0, y - y0];
  const at = (dx: number, dy: number): number =>
    values[(y0 + dy) * columns + ((x0 + dx) % columns)]!;
  return (
    (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy
  );
}

type Point = { readonly lon: number; readonly lat: number; readonly speed: number };

/**
 * Lines along the flow, evenly spaced on the flat map (Jobard and Lefer, 1997). The fastest water
 * comes first, so that great currents get whole lines and others fill in around them.
 */
export function traceCurrents(flow: Flow): EarthLine[] {
  const { columns, rows, cellDeg, west, south } = flow.east;
  const near = createNeighborhood(SPACING_DEG);
  const seeds: Point[] = [];
  for (let y = 0; y < rows; y += 2) {
    for (let x = 0; x < columns; x += 2) {
      const [lon, lat] = [west + x * cellDeg, south + y * cellDeg];
      const speed = Math.hypot(valueAt(flow.east, lon, lat), valueAt(flow.north, lon, lat));
      if (speed >= MIN_SPEED) {
        seeds.push({ lon, lat, speed });
      }
    }
  }
  seeds.sort((a, b) => b.speed - a.speed);
  return seeds.flatMap((seed) => {
    if (near.isWithin(seed, SPACING_DEG)) {
      return [];
    }
    const back = follow(flow, seed, -1, near);
    const line = [...back.reverse(), seed, ...follow(flow, seed, 1, near)];
    if (line.length * STEP_DEG < MIN_LENGTH_DEG) {
      return [];
    }
    line.forEach(near.add);
    return splitByKind(flow, line);
  });
}

function follow(flow: Flow, seed: Point, way: 1 | -1, near: Neighborhood): Point[] {
  const own = createNeighborhood(SPACING_DEG);
  const points: Point[] = [];
  let { lon, lat } = seed;
  const stepAt = (atLon: number, atLat: number) => {
    const east = valueAt(flow.east, atLon, atLat) / Math.cos((atLat * Math.PI) / 180);
    const north = valueAt(flow.north, atLon, atLat);
    const length = Math.hypot(east, north);
    return [(way * STEP_DEG * east) / length, (way * STEP_DEG * north) / length] as const;
  };
  while (points.length * STEP_DEG < MAX_LENGTH_DEG / 2) {
    const [halfLon, halfLat] = stepAt(lon, lat);
    const [stepLon, stepLat] = stepAt(lon + halfLon / 2, lat + halfLat / 2);
    lon += stepLon;
    lat += stepLat;
    const speed = Math.hypot(valueAt(flow.east, lon, lat), valueAt(flow.north, lon, lat));
    const point = { lon, lat, speed };
    if (!(speed >= MIN_SPEED) || near.isWithin(point, SPACING_DEG * CLOSE)) {
      break;
    }
    // Its own path counts once it is well behind, so that eddies do not wind up.
    const behind = points.length - Math.ceil((2 * SPACING_DEG) / STEP_DEG);
    if (behind >= 0) {
      own.add(points[behind]!);
    }
    if (own.isWithin(point, SPACING_DEG * CLOSE)) {
      break;
    }
    points.push(point);
  }
  return points;
}

type Neighborhood = {
  readonly add: (point: Point) => void;
  readonly isWithin: (point: Point, distanceDeg: number) => boolean;
};

/** Points found by place, for distances up to `reachDeg`. */
function createNeighborhood(reachDeg: number): Neighborhood {
  const columns = Math.floor(360 / reachDeg);
  const cells = new Map<number, Point[]>();
  const columnOf = (lon: number): number =>
    Math.floor(((((lon + 180) % 360) + 360) % 360) / (360 / columns)) % columns;
  const rowOf = (lat: number): number => Math.floor((lat + 90) / reachDeg);
  return {
    add: (point) => {
      const key = rowOf(point.lat) * columns + columnOf(point.lon);
      cells.set(key, [...(cells.get(key) ?? []), point]);
    },
    isWithin: ({ lon, lat }, distanceDeg) => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const column = (columnOf(lon) + dx + columns) % columns;
          for (const other of cells.get((rowOf(lat) + dy) * columns + column) ?? []) {
            const apart = Math.abs(other.lon - lon) % 360;
            if (Math.hypot(Math.min(apart, 360 - apart), other.lat - lat) < distanceDeg) {
              return true;
            }
          }
        }
      }
      return false;
    },
  };
}

/** Cuts a line where its water turns from warm to cold for its latitude, or from fast to slow. */
function splitByKind(flow: Flow, line: readonly Point[]): EarthLine[] {
  const warmth = steady(
    line.map(({ lon, lat }) => {
      const value = valueAt(flow.warmth, lon, lat);
      return value >= WARM_FROM_C ? "warm" : value <= -WARM_FROM_C ? "cold" : "even";
    }),
  );
  const strength = steady(line.map(({ speed }) => (speed >= STRONG_SPEED ? "Strong" : "")));
  const kinds = line.map((_, i) => `${warmth[i]}${strength[i]}`);
  const parts: EarthLine[] = [];
  for (let from = 0, to = 0; from < line.length - 1; from = to) {
    to = from + 1;
    while (to < line.length - 1 && kinds[to] === kinds[from]) {
      to++;
    }
    const lonLat = line.slice(from, to + 1).flatMap(({ lon, lat }) => [lon, lat]);
    parts.push({ kind: kinds[from]!, lonLat });
  }
  return parts;
}

/** Gives runs that are too short the value before them, or after them at the start. */
function steady(values: readonly string[]): string[] {
  const runs: { value: string; length: number }[] = [];
  for (const value of values) {
    const last = runs[runs.length - 1];
    if (last?.value === value) {
      last.length++;
    } else {
      runs.push({ value, length: 1 });
    }
  }
  const isLong = (run: { length: number }): boolean => run.length * STEP_DEG >= MIN_RUN_DEG;
  let value = (runs.find(isLong) ?? runs[0]!).value;
  return runs.flatMap((run) => {
    value = isLong(run) ? run.value : value;
    return Array.from({ length: run.length }, () => value);
  });
}

/** The size of a character of a name on a view of the whole world, where names have the least room. */
const CHARACTER_DEG = 1.4;
const NAME_HEIGHT_DEG = 3;
/** How far a name may move, east or west and north or south. */
const NAME_REACH_DEG = [18, 6] as const;
const COST_PER_DEG = 1.5;
const LAND_COST = 0.8;
const NO_ROOM_COST = 1000;

/** Moves names off the lines and each other to the nearest clear place, over the sea rather than land. */
export function placeCurrentNames(
  names: readonly MapLabel[],
  lines: readonly EarthLine[],
  sea: SeaGrid,
): MapLabel[] {
  const points = lines.flatMap(({ lonLat }) =>
    lonLat.flatMap((lon, i) => (i % 2 === 0 ? [[lon, lonLat[i + 1]!] as const] : [])),
  );
  const placed: MapLabel[] = [];
  const halfWidth = ({ text }: MapLabel): number => (text.length * CHARACTER_DEG) / 2;
  const [reachX, reachY] = NAME_REACH_DEG;
  for (const { text, lonDeg, latDeg, radiusDeg } of names) {
    const half = halfWidth({ text, lonDeg, latDeg, radiusDeg });
    // By how far east and north of the name they are, those it could cover.
    const near = points
      .map(([lon, lat]) => [((lon - lonDeg + 900) % 360) - 180, lat - latDeg] as const)
      .filter(([x, y]) => Math.abs(x) < reachX + half && Math.abs(y) < reachY + NAME_HEIGHT_DEG);
    const costOf = (dx: number, dy: number): number => {
      const [lon, lat] = [lonDeg + dx, latDeg + dy];
      const covered = near.filter(
        ([x, y]) => Math.abs(x - dx) < half && Math.abs(y - dy) < NAME_HEIGHT_DEG / 2,
      ).length;
      let ashore = 0;
      for (let x = -half; x <= half; x += CHARACTER_DEG) {
        ashore += Number.isNaN(valueAt(sea, lon + x, lat)) ? LAND_COST : 0;
      }
      const isClear = placed.every(
        (other) =>
          Math.abs(other.lonDeg - lon) > half + halfWidth(other) + 1 ||
          Math.abs(other.latDeg - lat) > NAME_HEIGHT_DEG * 1.3,
      );
      const hasRoom = isClear && Math.abs(lon) + half < 178;
      return covered + ashore + Math.hypot(dx, dy) * COST_PER_DEG + (hasRoom ? 0 : NO_ROOM_COST);
    };
    let best = { dx: 0, dy: 0, cost: costOf(0, 0) };
    for (let dy = -reachY; dy <= reachY; dy += 0.5) {
      for (let dx = -reachX; dx <= reachX; dx += 0.5) {
        const cost = costOf(dx, dy);
        best = cost < best.cost ? { dx, dy, cost } : best;
      }
    }
    placed.push({ text, lonDeg: lonDeg + best.dx, latDeg: latDeg + best.dy, radiusDeg });
  }
  return placed;
}
