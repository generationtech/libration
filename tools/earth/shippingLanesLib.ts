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
 * Finds the shortest ways by sea. Such a way is a string pulled taut around the land, so it bends only
 * at corners of coasts: the corners are the nodes of a graph, joined where one can be seen from the other.
 */

import { distanceKm, type LonLat } from "../../src/core/greatCircle";

export type Ring = readonly (readonly [number, number])[];

/** Cells of land and sea, and nothing between: a cell with any land in it is land. */
export type SeaGrid = {
  readonly cellDeg: number;
  readonly width: number;
  readonly height: number;
  /** By rows from the north. 1 is land. */
  readonly land: Uint8Array;
};

const FINE_PER_CELL = 5;
const DEG = Math.PI / 180;

export function createSeaGrid(polygons: readonly (readonly Ring[])[], cellDeg: number): SeaGrid {
  const width = Math.round(360 / cellDeg);
  const height = Math.round(180 / cellDeg);
  const land = new Uint8Array(width * height);
  const fineDeg = cellDeg / FINE_PER_CELL;
  const crossings: number[][] = Array.from({ length: height * FINE_PER_CELL }, () => []);
  for (const rings of polygons) {
    const rows = new Map<number, number[]>();
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [[x0, y0], [x1, y1]] = [ring[i - 1]!, ring[i]!];
        const first = Math.ceil((90 - Math.max(y0, y1)) / fineDeg - 0.5);
        const last = Math.ceil((90 - Math.min(y0, y1)) / fineDeg - 0.5);
        for (let row = first; row < last; row++) {
          const lat = 90 - (row + 0.5) * fineDeg;
          const at = x0 + ((x1 - x0) * (lat - y0)) / (y1 - y0);
          rows.set(row, [...(rows.get(row) ?? []), at]);
        }
      }
    }
    for (const [row, xs] of rows) {
      crossings[row]?.push(...xs.sort((a, b) => a - b));
    }
  }
  crossings.forEach((xs, fineRow) => {
    const row = Math.floor(fineRow / FINE_PER_CELL) * width;
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const first = Math.floor((xs[i]! + 180) / cellDeg);
      const last = Math.min(width - 1, Math.floor((xs[i + 1]! + 180) / cellDeg));
      land.fill(1, row + Math.max(0, first), row + last + 1);
    }
  });
  const grid = { cellDeg, width, height, land };
  fillPonds(grid);
  return grid;
}

/** Seas smaller than this are bays that the grid cuts off. */
const MIN_SEA_CELLS = 100;

function fillPonds({ width, height, land }: SeaGrid): void {
  const isSeen = Uint8Array.from(land);
  for (let start = 0; start < land.length; start++) {
    if (isSeen[start]) {
      continue;
    }
    const cells = [start];
    isSeen[start] = 1;
    for (let i = 0; i < cells.length; i++) {
      const row = Math.floor(cells[i]! / width);
      const column = cells[i]! % width;
      for (const [nextRow, nextColumn] of [
        [row - 1, column],
        [row + 1, column],
        [row, (column + 1) % width],
        [row, (column + width - 1) % width],
      ] as const) {
        const next = nextRow * width + nextColumn;
        if (nextRow >= 0 && nextRow < height && !isSeen[next]) {
          isSeen[next] = 1;
          cells.push(next);
        }
      }
    }
    if (cells.length < MIN_SEA_CELLS) {
      cells.forEach((cell) => (land[cell] = 1));
    }
  }
}

export function isLand({ cellDeg, width, height, land }: SeaGrid, { lonDeg, latDeg }: LonLat): boolean {
  const column = Math.floor((((lonDeg + 180) % 360) + 360) % 360 / cellDeg);
  const row = Math.min(height - 1, Math.floor((90 - latDeg) / cellDeg));
  return land[row * width + column] === 1;
}

type SeaNode = LonLat & {
  /** Where a string can touch land here, as signs of east and north. None: it may end or turn here freely. */
  readonly landAt: readonly (readonly [number, number])[];
  readonly xyz: Vector;
  /** The ways to the east and to the north from here. */
  readonly east: Vector;
  readonly north: Vector;
};

type Vector = readonly [number, number, number];

type Edge = { readonly to: number; readonly km: number };

/** No way goes beyond these latitudes. */
export type Limits = { readonly northDeg: number; readonly southDeg: number };

export type SeaWays = {
  /** The places passed, from the first to the last. */
  readonly wayBetween: (from: string, to: string) => LonLat[];
};

/**
 * @param places the ends of ways, by name, on a coast or at sea
 * @param passages chains of places that ships go through where the grid shows land
 */
export function createSeaWays(
  grid: SeaGrid,
  places: Readonly<Record<string, LonLat>>,
  passages: readonly (readonly LonLat[])[],
  limits: Limits,
): SeaWays {
  const nodes: SeaNode[] = [];
  const addNode = (at: LonLat, landAt: SeaNode["landAt"] = []): number =>
    nodes.push({ lonDeg: at.lonDeg, latDeg: at.latDeg, landAt, ...directionsAt(at) }) - 1;
  for (const { at, landAt } of cornersOfCoasts(grid, limits)) {
    addNode(at, landAt);
  }
  const forced: [number, number][] = [];
  const passageNodes = new Map<string, number>();
  for (const passage of passages) {
    passage.map((at) => {
      const node = addNode(at);
      passageNodes.set(keyOf(at), node);
      return node;
    }).forEach((node, i, all) => {
      if (i > 0) {
        forced.push([all[i - 1]!, node]);
      }
    });
  }
  const placeNodes = new Map<string, number>();
  for (const [name, at] of Object.entries(places)) {
    const inPassage = passageNodes.get(keyOf(at));
    const node = inPassage ?? addNode(at);
    placeNodes.set(name, node);
    if (inPassage === undefined && isLand(grid, at)) {
      forced.push([node, addNode(nearestSea(grid, name, at))]);
    }
  }

  const edges: Edge[][] = nodes.map(() => []);
  const join = (a: number, b: number): void => {
    const km = distanceKm(nodes[a]!, nodes[b]!);
    edges[a]!.push({ to: b, km });
    edges[b]!.push({ to: a, km });
  };
  forced.forEach(([a, b]) => join(a, b));
  const alongCoast = 1.1 * grid.cellDeg * DEG;
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      const [from, to] = [nodes[a]!, nodes[b]!];
      if (
        mayTouch(from, to, alongCoast) &&
        mayTouch(to, from, alongCoast) &&
        isOpen(grid, from.xyz, to.xyz, limits)
      ) {
        join(a, b);
      }
    }
  }

  const waysFrom = new Map<string, Int32Array>();
  return {
    wayBetween: (from, to) => {
      const before = waysFrom.get(from) ?? shortestWays(edges, placeNodes.get(from)!);
      waysFrom.set(from, before);
      const way: LonLat[] = [];
      for (let node = placeNodes.get(to)!; node >= 0; node = before[node]!) {
        way.unshift({ lonDeg: nodes[node]!.lonDeg, latDeg: nodes[node]!.latDeg });
      }
      if (way.length < 2) {
        throw new Error(`No way by sea from ${from} to ${to}`);
      }
      return way;
    },
  };
}

function cornersOfCoasts(
  { cellDeg, width, height, land }: SeaGrid,
  { northDeg, southDeg }: Limits,
): { at: LonLat; landAt: [number, number][] }[] {
  const corners: { at: LonLat; landAt: [number, number][] }[] = [];
  const isLandAt = (row: number, column: number): boolean =>
    row >= 0 && row < height && land[row * width + ((column + width) % width)] === 1;
  for (let row = 0; row < height; row++) {
    const latDeg = 90 - (row + 0.5) * cellDeg;
    if (latDeg > northDeg || latDeg < southDeg) {
      continue;
    }
    for (let column = 0; column < width; column++) {
      if (isLandAt(row, column)) {
        continue;
      }
      const landAt = [-1, 1].flatMap((east) =>
        [-1, 1]
          .filter(
            (north) =>
              isLandAt(row - north, column + east) &&
              !isLandAt(row - north, column) &&
              !isLandAt(row, column + east),
          )
          .map((north): [number, number] => [east, north]),
      );
      if (landAt.length > 0) {
        corners.push({ at: { lonDeg: (column + 0.5) * cellDeg - 180, latDeg }, landAt });
      }
    }
  }
  return corners;
}

/** Whether a taut string from `node` to `other` can bend at `node`: it has to go past the land, not at it or away. */
function mayTouch(node: SeaNode, other: SeaNode, alongCoast: number): boolean {
  if (node.landAt.length === 0) {
    return true;
  }
  const east = dot(node.east, other.xyz);
  const north = dot(node.north, other.xyz);
  // Along a coast that runs with the grid, a great circle leaves a little to one side.
  if (Math.abs(east) < alongCoast || Math.abs(north) < alongCoast) {
    return true;
  }
  const turn = Math.sign(east) * Math.sign(north);
  for (const [landEast, landNorth] of node.landAt) {
    if (turn !== landEast * landNorth) {
      return true;
    }
  }
  return false;
}

/** Looks at a few places on the way first: most ways are blocked, and that finds most of them. */
const FIRST_HALVINGS = 4;

function isOpen(grid: SeaGrid, a: Vector, b: Vector, limits: Limits): boolean {
  const angleDeg = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / DEG;
  const halvings = Math.max(1, Math.ceil(Math.log2(angleDeg / (grid.cellDeg / 2.5))));
  return (
    (halvings <= FIRST_HALVINGS || isOpenWhenHalved(grid, a, b, limits, FIRST_HALVINGS)) &&
    isOpenWhenHalved(grid, a, b, limits, halvings)
  );
}

function isOpenWhenHalved(grid: SeaGrid, a: Vector, b: Vector, limits: Limits, times: number): boolean {
  const [x, y, z] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const length = Math.sqrt(x * x + y * y + z * z);
  const middle: Vector = [x / length, y / length, z / length];
  const latDeg = Math.asin(middle[2]) / DEG;
  return (
    latDeg <= limits.northDeg &&
    latDeg >= limits.southDeg &&
    !isLand(grid, { lonDeg: Math.atan2(y, x) / DEG, latDeg }) &&
    (times <= 1 ||
      (isOpenWhenHalved(grid, a, middle, limits, times - 1) &&
        isOpenWhenHalved(grid, middle, b, limits, times - 1)))
  );
}

const MAX_CELLS_TO_SEA = 4;

function nearestSea(grid: SeaGrid, name: string, at: LonLat): LonLat {
  const { cellDeg } = grid;
  let best: LonLat | undefined;
  for (let i = -MAX_CELLS_TO_SEA; i <= MAX_CELLS_TO_SEA; i++) {
    for (let k = -MAX_CELLS_TO_SEA; k <= MAX_CELLS_TO_SEA; k++) {
      const sea = {
        lonDeg: (Math.floor(at.lonDeg / cellDeg) + i + 0.5) * cellDeg,
        latDeg: (Math.floor(at.latDeg / cellDeg) + k + 0.5) * cellDeg,
      };
      if (!isLand(grid, sea) && (!best || distanceKm(at, sea) < distanceKm(at, best))) {
        best = sea;
      }
    }
  }
  if (!best) {
    throw new Error(`${name} is too far from the sea`);
  }
  return best;
}

/** For each node, the one before it on the shortest way from `start`; -1 at the start and where there is none. */
function shortestWays(edges: readonly (readonly Edge[])[], start: number): Int32Array {
  const before = new Int32Array(edges.length).fill(-1);
  const km = new Float64Array(edges.length).fill(Infinity);
  const isDone = new Uint8Array(edges.length);
  km[start] = 0;
  for (;;) {
    let node = -1;
    for (let i = 0; i < km.length; i++) {
      if (!isDone[i] && km[i]! < (node < 0 ? Infinity : km[node]!)) {
        node = i;
      }
    }
    if (node < 0) {
      return before;
    }
    isDone[node] = 1;
    for (const edge of edges[node]!) {
      if (km[node]! + edge.km < km[edge.to]!) {
        km[edge.to] = km[node]! + edge.km;
        before[edge.to] = node;
      }
    }
  }
}

const keyOf = ({ lonDeg, latDeg }: LonLat): string => `${lonDeg},${latDeg}`;

const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function directionsAt({ lonDeg, latDeg }: LonLat): Pick<SeaNode, "xyz" | "east" | "north"> {
  const [sinLon, cosLon] = [Math.sin(lonDeg * DEG), Math.cos(lonDeg * DEG)];
  const [sinLat, cosLat] = [Math.sin(latDeg * DEG), Math.cos(latDeg * DEG)];
  return {
    xyz: [cosLat * cosLon, cosLat * sinLon, sinLat],
    east: [-sinLon, cosLon, 0],
    north: [-sinLat * cosLon, -sinLat * sinLon, cosLat],
  };
}
