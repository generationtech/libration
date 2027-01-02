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

/** The places where a grid of numbers is highest or lowest, without the small bumps. */

import type { SmoothGrid } from "./smoothGrid";

export type GridPeak = Readonly<{ lonDeg: number; latDeg: number; value: number }>;

/**
 * The peaks that stand out by at least `prominence`: one has to go down that far before the ground
 * rises to a higher one. With `sign` −1, the hollows.
 */
export function gridPeaks(grid: SmoothGrid, sign: 1 | -1, prominence: number): GridPeak[] {
  const { width, height, values } = grid;
  const order = Uint32Array.from(values, (_, i) => i).sort(
    (a, b) => sign * (values[b]! - values[a]!) || a - b,
  );
  // As if the sea fell: land comes up at the peaks and joins. The higher peak of two gives the
  // joined land its name, and the other one is as high as it stood above the water then.
  const landOf = new Int32Array(values.length).fill(-1);
  const find = (place: number): number => {
    let land = place;
    while (landOf[land] !== land) {
      landOf[land] = landOf[landOf[land]!]!;
      land = landOf[land]!;
    }
    return land;
  };
  const peaks: number[] = [];
  const standsOut = (peak: number, water: number) =>
    sign * (values[peak]! - values[water]!) >= prominence;
  for (const place of order) {
    landOf[place] = place;
    const row = Math.floor(place / width);
    const column = place % width;
    for (let down = -1; down <= 1; down++) {
      if (row + down < 0 || row + down >= height) continue;
      for (let east = -1; east <= 1; east++) {
        const other = (row + down) * width + ((column + east + width) % width);
        if (landOf[other] === -1) continue;
        const here = find(place);
        const there = find(other);
        if (here === there) continue;
        // The land with the higher peak came up first.
        const hereIsHigher = sign * (values[here]! - values[there]!) > 0;
        const [higher, lower] = hereIsHigher ? [here, there] : [there, here];
        if (standsOut(lower, place)) peaks.push(lower);
        landOf[lower] = higher;
      }
    }
  }
  if (order.length > 0 && standsOut(order[0]!, order[order.length - 1]!)) peaks.push(order[0]!);
  return peaks.map((place) => ({
    lonDeg: ((place % width) * 360) / width - 180,
    latDeg: 90 - (Math.floor(place / width) * 180) / (height - 1),
    value: values[place]!,
  }));
}
