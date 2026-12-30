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

/** Turns the time zone grid into the file `src/core/timeZoneMap.ts` reads, which describes it. */

import { seaOffsetHours } from "../../src/core/dateLine";
import { simplifyLine } from "../../src/core/simplifyLine";
import type { TimeZoneGrid } from "../../src/core/timeZoneGrid";
import {
  NO_AREA,
  type TimeZoneMapArea,
  type TimeZoneMapLabel,
} from "../../src/core/timeZoneMap";

/** A line in corners of cells: columns from 0 at 180° W, rows from 0 at the north pole. */
export type GridLine = { left: number; right: number; points: number[] };
export type GridMap = {
  readonly columns: number;
  readonly rows: number;
  readonly areas: TimeZoneMapArea[];
  /** The area of every cell, row by row. */
  readonly cells: Uint16Array;
};

/** Every cell's area, with what no zone claims divided by the clock of its longitude. */
export function divideWorld(grid: TimeZoneGrid): GridMap {
  const { rows } = grid;
  const columns = rows * 2;
  const cellDeg = 180 / rows;
  const areas: TimeZoneMapArea[] = [];
  const indexOf = new Map<string, number>();
  const areaIndex = (area: TimeZoneMapArea): number => {
    const key = JSON.stringify(area);
    let index = indexOf.get(key);
    if (index === undefined) {
      index = areas.push(area) - 1;
      indexOf.set(key, index);
    }
    return index;
  };
  const seaAreas = new Map<number | null, number>();
  const seaAreaIndex = (seaOffsetHours: number | null): number => {
    let index = seaAreas.get(seaOffsetHours);
    if (index === undefined) {
      index = areaIndex(seaOffsetHours === null ? { zones: [] } : { seaOffsetHours });
      seaAreas.set(seaOffsetHours, index);
    }
    return index;
  };
  const cells = new Uint16Array(rows * columns);
  for (let row = 0; row < rows; row++) {
    const latDeg = 90 - (row + 0.5) * cellDeg;
    const end = grid.rowStarts[row + 1]!;
    for (let run = grid.rowStarts[row]!; run < end; run++) {
      const from = grid.columns[run]!;
      const to = run + 1 < end ? grid.columns[run + 1]! : columns;
      const zones = grid.areas[grid.areaOfRun[run]!]!;
      if (zones.length > 0) {
        cells.fill(areaIndex({ zones }), row * columns + from, row * columns + to);
        continue;
      }
      for (let column = from; column < to; column++) {
        const lonDeg = (column + 0.5) * cellDeg - 180;
        cells[row * columns + column] = seaAreaIndex(seaOffsetHours({ lonDeg, latDeg }));
      }
    }
  }
  return { columns, rows, areas, cells };
}

const EAST = 0;
const SOUTH = 1;
const WEST = 2;
const NORTH = 3;
const STEP_X = [1, 0, -1, 0] as const;
const STEP_Y = [0, 1, 0, -1] as const;

/** The edges between areas, each from one place where three areas meet to the next. */
export function traceLines({ columns, rows, cells }: GridMap): GridLine[] {
  const cell = (x: number, y: number): number =>
    y < 0 || y >= rows ? NO_AREA : cells[y * columns + ((x + columns) % columns)]!;
  /** The areas left and right of a step from a corner. */
  const sides = (x: number, y: number, direction: number): [number, number] => {
    const northEast = cell(x, y - 1);
    const southEast = cell(x, y);
    const southWest = cell(x - 1, y);
    const northWest = cell(x - 1, y - 1);
    switch (direction) {
      case EAST:
        return [northEast, southEast];
      case SOUTH:
        return [southEast, southWest];
      case WEST:
        return [southWest, northWest];
      default:
        return [northWest, northEast];
    }
  };
  const isEdge = (x: number, y: number, direction: number): boolean => {
    if ((direction === NORTH && y === 0) || (direction === SOUTH && y === rows)) {
      return false;
    }
    // The map is cut at 180°, so an area there has an edge even where it goes on.
    if (x % columns === 0 && (direction === NORTH || direction === SOUTH)) {
      return true;
    }
    const [left, right] = sides(x, y, direction);
    return left !== right;
  };
  const edgesAt = (x: number, y: number): number[] =>
    [EAST, SOUTH, WEST, NORTH].filter((direction) => isEdge(x, y, direction));

  const walked = new Uint8Array((rows + 1) * columns);
  const lines: GridLine[] = [];
  const walk = (startX: number, startY: number, startDirection: number): void => {
    // On the cut, a line to the west starts at the other end of the map.
    let x = startX === 0 && startDirection === WEST ? columns : startX;
    let y = startY;
    let direction = startDirection;
    const [left, right] = sides(x, y, direction);
    const points = [x, y];
    for (;;) {
      walked[y * columns + (x % columns)]! |= 1 << direction;
      x += STEP_X[direction]!;
      y += STEP_Y[direction]!;
      const back = (direction + 2) % 4;
      walked[y * columns + (x % columns)]! |= 1 << back;
      points.push(x, y);
      const edges = edgesAt(x, y);
      if (edges.length !== 2 || (x % columns === startX && y === startY)) {
        break;
      }
      direction = edges[0] === back ? edges[1]! : edges[0]!;
    }
    lines.push({ left, right, points });
  };
  const walkFrom = (isStart: (edges: number) => boolean): void => {
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x < columns; x++) {
        const isFlat = x > 0 && cell(x - 1, y) === cell(x, y) && cell(x - 1, y - 1) === cell(x, y - 1);
        if (isFlat && cell(x, y) === cell(x, y - 1)) {
          continue;
        }
        const edges = edgesAt(x, y);
        if (isStart(edges.length)) {
          for (const direction of edges) {
            if ((walked[y * columns + x]! & (1 << direction)) === 0) {
              walk(x, y, direction);
            }
          }
        }
      }
    }
  };
  walkFrom((edges) => edges > 2);
  // What is left are closed lines that meet no other.
  walkFrom((edges) => edges === 2);
  return lines;
}

/** Lines without the steps of the cells. A closed line that comes to nothing is left out. */
export function smoothLines(lines: readonly GridLine[], toleranceCells: number): GridLine[] {
  return lines
    .map((line) => ({ ...line, points: simplifyLine(line.points, toleranceCells) }))
    .filter(({ points }) => {
      const end = points.length - 2;
      const isClosed = points[0] === points[end] && points[1] === points[end + 1];
      return !isClosed || points.length > 6;
    });
}

/** Latitudes at which the sea is labelled. The first is south of nearly all land but Antarctica. */
const SEA_LABEL_LATS_DEG = [-55, -43, -31, -19, -7, 5, 17, 29, 41, 53, 65, 77, 86] as const;
/** Half as wide as a band with nothing in it, less a little. */
const SEA_LABEL_RADIUS_DEG = 3.4;

/**
 * The middle of the widest part of every zone, and places in the middle of the bands at sea; found on
 * every `coarseness`th cell.
 */
export function placeLabels(map: GridMap, coarseness: number): TimeZoneMapLabel[] {
  const columns = Math.floor(map.columns / coarseness);
  const rows = Math.floor(map.rows / coarseness);
  const area = (x: number, y: number): number =>
    map.cells[
      Math.floor((y + 0.5) * coarseness) * map.columns + Math.floor((x + 0.5) * coarseness)
    ]!;
  // Distance to the nearest other area in steps of 5 (7 at a slant), by one pass each way.
  const distance = new Int32Array(columns * rows).fill(0x3fffffff);
  const relax = (x: number, y: number, fromX: number, fromY: number, step: number): void => {
    const at = y * columns + x;
    const known =
      fromX < 0 || fromX >= columns || fromY < 0 || fromY >= rows || area(fromX, fromY) !== area(x, y)
        ? 0
        : distance[fromY * columns + fromX]!;
    distance[at] = Math.min(distance[at]!, known + step);
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      relax(x, y, x - 1, y, 5);
      relax(x, y, x - 1, y - 1, 7);
      relax(x, y, x, y - 1, 5);
      relax(x, y, x + 1, y - 1, 7);
    }
  }
  const best = new Map<number, number>();
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = columns - 1; x >= 0; x--) {
      relax(x, y, x + 1, y, 5);
      relax(x, y, x + 1, y + 1, 7);
      relax(x, y, x, y + 1, 5);
      relax(x, y, x - 1, y + 1, 7);
      const at = y * columns + x;
      const known = best.get(area(x, y));
      if (known === undefined || distance[at]! > distance[known]!) {
        best.set(area(x, y), at);
      }
    }
  }
  const cellDeg = 360 / columns;
  const rounded = (value: number): number => Math.round(value * 100) / 100;
  const seaLabels = SEA_LABEL_LATS_DEG.flatMap((latDeg) => {
    const y = Math.floor((90 - latDeg) / cellDeg);
    const labels: TimeZoneMapLabel[] = [];
    for (let from = 0, to = 0; from < columns; from = to) {
      const index = area(from, y);
      while (to < columns && area(to, y) === index) {
        to++;
      }
      const middle = Math.floor((from + to) / 2);
      const radiusDeg = (distance[y * columns + middle]! / 5) * cellDeg;
      if ("seaOffsetHours" in map.areas[index]! && radiusDeg >= SEA_LABEL_RADIUS_DEG) {
        const lonDeg = rounded((middle * cellDeg) - 180);
        labels.push({ area: index, lonDeg, latDeg, radiusDeg: rounded(radiusDeg) });
      }
    }
    return labels;
  });
  const zoneLabels = [...best]
    .filter(([index]) => {
      const area = map.areas[index]!;
      return "zones" in area && area.zones.length > 0;
    })
    .map(([index, at]) => ({
      area: index,
      lonDeg: rounded(((at % columns) + 0.5) * cellDeg - 180),
      latDeg: rounded(90 - (Math.floor(at / columns) + 0.5) * cellDeg),
      radiusDeg: rounded((distance[at]! / 5) * cellDeg),
    }))
    .sort((a, b) => b.radiusDeg - a.radiusDeg);
  return [...zoneLabels, ...seaLabels];
}

/** The file before compression. */
export function encodeTimeZoneMap(
  { columns, areas }: Pick<GridMap, "columns" | "areas">,
  lines: readonly GridLine[],
  labels: readonly TimeZoneMapLabel[],
  release: string,
): Uint8Array {
  const bytes = [...new TextEncoder().encode(`${JSON.stringify({ release, columns, areas, labels })}\n`)];
  const write = (value: number): void => {
    let rest = value;
    while (rest > 127) {
      bytes.push((rest & 127) | 128);
      rest >>>= 7;
    }
    bytes.push(rest);
  };
  const writeSigned = (value: number): void => write(value < 0 ? -2 * value - 1 : 2 * value);
  let x = 0;
  let y = 0;
  write(lines.length);
  for (const { left, right, points } of lines) {
    write(left + 1);
    write(right + 1);
    write(points.length / 2);
    for (let i = 0; i < points.length; i += 2) {
      writeSigned(points[i]! - x);
      writeSigned(points[i + 1]! - y);
      x = points[i]!;
      y = points[i + 1]!;
    }
  }
  return Uint8Array.from(bytes);
}
