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
 * Which time zones a place is in, from a bundled grid of the world.
 *
 * The file is gzipped. Inside is a line of JSON, `{ release, rows, areas }`, then every row of cells
 * from north to south. A cell is `180 / rows` degrees each way and belongs to one of `areas`, each a
 * list of IANA zones: none at sea, two where a place is disputed. A row is written as runs of one
 * area, west to east, in variable-length integers: the number of runs, then for each run either
 *
 * - `2 * skipped`, and its first column less that of a run in the row above, zigzag: the run
 *   continues that one, `skipped` runs past the last one continued; or
 * - `2 * area + 1`, and its first column less that of the run before it.
 */

/** How far ahead in the row above, and how far to a side, a run looks for one to continue. */
export const MATCH_REACH_RUNS = 60;
export const MATCH_REACH_COLUMNS = 60;

export type TimeZoneGrid = {
  /** The release of the source it was made from. */
  readonly release: string;
  readonly rows: number;
  readonly areas: readonly (readonly string[])[];
  /** Where each row's runs start in `columns` and `areaOfRun`, and after the last, where they end. */
  readonly rowStarts: Uint32Array;
  readonly columns: Uint16Array;
  readonly areaOfRun: Uint16Array;
};

export function decodeTimeZoneGrid(bytes: Uint8Array): TimeZoneGrid {
  const headerEnd = bytes.indexOf(10);
  const { release, rows, areas } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(0, headerEnd)),
  ) as Pick<TimeZoneGrid, "release" | "rows" | "areas">;
  let at = headerEnd + 1;
  const read = (): number => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++];
      if (byte === undefined) {
        throw new Error("Time zone grid ends early");
      }
      value |= (byte & 127) << shift;
      if (byte < 128) {
        return value;
      }
    }
  };
  const rowStarts = new Uint32Array(rows + 1);
  const columns: number[] = [];
  const areaOfRun: number[] = [];
  let above = 0;
  for (let row = 0; row < rows; row++) {
    const start = columns.length;
    let next = above;
    let previousColumn = 0;
    for (let left = read(); left > 0; left--) {
      const kind = read();
      const by = read();
      if (kind % 2 === 0) {
        const continued = next + kind / 2;
        columns.push(columns[continued]! + (by % 2 === 0 ? by / 2 : -(by + 1) / 2));
        areaOfRun.push(areaOfRun[continued]!);
        next = continued + 1;
      } else {
        columns.push(previousColumn + by);
        areaOfRun.push((kind - 1) / 2);
      }
      previousColumn = columns[columns.length - 1]!;
    }
    above = start;
    rowStarts[row + 1] = columns.length;
  }
  return {
    release,
    rows,
    areas,
    rowStarts,
    columns: Uint16Array.from(columns),
    areaOfRun: Uint16Array.from(areaOfRun),
  };
}

/** The IANA zones that claim a place: none at sea or on unclaimed ice, two where it is disputed. */
export function timeZonesAt(
  grid: TimeZoneGrid,
  { latDeg, lonDeg }: { readonly latDeg: number; readonly lonDeg: number },
): readonly string[] {
  const { rows, rowStarts, columns, areaOfRun, areas } = grid;
  const cellDeg = 180 / rows;
  const row = Math.min(rows - 1, Math.max(0, Math.floor((90 - latDeg) / cellDeg)));
  const column = Math.floor(((((lonDeg + 180) % 360) + 360) % 360) / cellDeg);
  let low = rowStarts[row]!;
  let high = rowStarts[row + 1]! - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (columns[middle]! <= column) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return areas[areaOfRun[low]!]!;
}
