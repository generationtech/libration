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


/** Turns time zone polygons into the file `src/core/timeZoneGrid.ts` reads, which describes it. */

import { MATCH_REACH_COLUMNS, MATCH_REACH_RUNS } from "../../src/core/timeZoneGrid";

export type Ring = readonly (readonly number[])[];
export type ZoneShape = { readonly name: string; readonly rings: readonly Ring[] };
/** A row of cells from west to east, as [first column, index in `areas`] pairs. */
export type Row = [column: number, area: number][];
export type ZoneGrid = { readonly areas: readonly (readonly string[])[]; readonly rows: Row[] };

/** Which zones hold the centre of each cell: none at sea, and two where a place is disputed. */
export function rasterizeZones(shapes: readonly ZoneShape[], rowCount: number): ZoneGrid {
  const columns = rowCount * 2;
  const cellDeg = 180 / rowCount;
  const cells = Array.from({ length: rowCount }, () => new Uint16Array(columns));
  const areas: string[][] = [[]];
  const areaIndex = new Map([["", 0]]);
  const areaWith = (area: number, name: string): number => {
    const names = [...new Set([...areas[area]!, name])].sort();
    const key = names.join("\n");
    const known = areaIndex.get(key);
    if (known !== undefined) {
      return known;
    }
    areaIndex.set(key, areas.length);
    return areas.push(names) - 1;
  };
  for (const shape of shapes) {
    const alone = areaWith(0, shape.name);
    // A row's crossings from every ring together: filling between pairs leaves holes empty.
    const crossings = new Map<number, number[]>();
    for (const ring of shape.rings) {
      for (let i = 1; i < ring.length; i++) {
        addCrossings(crossings, ring[i - 1]!, ring[i]!, cellDeg, rowCount);
      }
    }
    for (const [row, xs] of crossings) {
      xs.sort((a, b) => a - b);
      const cellsInRow = cells[row]!;
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const from = Math.max(0, Math.ceil(xs[i]! - 0.5));
        const to = Math.min(columns, Math.ceil(xs[i + 1]! - 0.5));
        for (let column = from; column < to; column++) {
          const held = cellsInRow[column]!;
          cellsInRow[column] = held === 0 ? alone : areaWith(held, shape.name);
        }
      }
    }
  }
  return { areas, rows: cells.map(runsOf) };
}

/** The file before compression. */
export function encodeTimeZoneGrid({ areas, rows }: ZoneGrid, release: string): Uint8Array {
  const bytes = [...new TextEncoder().encode(`${JSON.stringify({ release, rows: rows.length, areas })}\n`)];
  const write = (value: number): void => {
    let rest = value;
    while (rest > 127) {
      bytes.push((rest & 127) | 128);
      rest >>>= 7;
    }
    bytes.push(rest);
  };
  let above: Row = [];
  for (const row of rows) {
    write(row.length);
    let next = 0;
    let previousColumn = 0;
    for (const [column, area] of row) {
      const match = above.findIndex(
        ([columnAbove, areaAbove], i) =>
          i >= next &&
          i < next + MATCH_REACH_RUNS &&
          areaAbove === area &&
          Math.abs(columnAbove - column) < MATCH_REACH_COLUMNS,
      );
      if (match >= 0) {
        const shift = column - above[match]![0];
        write((match - next) * 2);
        write(shift < 0 ? -2 * shift - 1 : 2 * shift);
        next = match + 1;
      } else {
        write(area * 2 + 1);
        write(column - previousColumn);
      }
      previousColumn = column;
    }
    above = row;
  }
  return Uint8Array.from(bytes);
}

function addCrossings(
  crossings: Map<number, number[]>,
  a: readonly number[],
  b: readonly number[],
  cellDeg: number,
  rowCount: number,
): void {
  const [north, south] = a[1]! > b[1]! ? [a, b] : [b, a];
  const top = (90 - north[1]!) / cellDeg - 0.5;
  const bottom = (90 - south[1]!) / cellDeg - 0.5;
  // Half-open, so a corner exactly on a row's centre is met once.
  for (let row = Math.max(0, Math.ceil(top)); row < bottom && row < rowCount; row++) {
    const lonDeg = north[0]! + ((row - top) / (bottom - top)) * (south[0]! - north[0]!);
    const xs = crossings.get(row);
    const x = (lonDeg + 180) / cellDeg;
    if (xs) {
      xs.push(x);
    } else {
      crossings.set(row, [x]);
    }
  }
}

function runsOf(cells: Uint16Array): Row {
  const row: Row = [];
  cells.forEach((area, column) => {
    if (row.length === 0 || row[row.length - 1]![1] !== area) {
      row.push([column, area]);
    }
  });
  return row;
}
