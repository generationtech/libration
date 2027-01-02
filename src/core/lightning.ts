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
 * Lightning of the last half hour, thinned to what a map can show. Each picture of it holds up to some
 * thousands of places. A map shows one mark in each cell of a grid, which gets finer as the map grows and is
 * fixed to the Earth, so that nothing jumps while the map moves.
 */

import type { LonLat } from "./greatCircle";

/** Lightning is shown for this long, and fades meanwhile. */
export const LIGHTNING_SHOWN_MINUTES = 30;

/** Where lightning was in the minutes before one moment, one entry in each list for every place. */
export type LightningPicture = Readonly<{
  takenAtMs: number;
  /** Time from this picture to the newest one of the same source. */
  minutesOld: number;
  lonDeg: Float32Array;
  latDeg: Float32Array;
  /** How much of it there was, from 0 to 1, on the scale of its source. */
  strength: Float32Array;
}>;

export type Lightning = LonLat & { readonly strength: number; readonly minutesOld: number };

/** What is closer together than this, up to 28 km, is one mark on any map. */
export const FINEST_LIGHTNING_CELL_DEG = 1 / 4;
const LARGEST_CELL_DEG = 2;
const CELL_PX = 10;

function lightningCellDeg(pxPerDeg: number): number {
  let cellDeg = LARGEST_CELL_DEG;
  while (cellDeg > FINEST_LIGHTNING_CELL_DEG && (cellDeg / 2) * pxPerDeg >= CELL_PX) cellDeg /= 2;
  return cellDeg;
}

const cellOf = (lonDeg: number, latDeg: number, cellDeg: number): number =>
  Math.floor((latDeg + 90) / cellDeg) * Math.ceil(360 / cellDeg) +
  Math.floor((lonDeg + 180) / cellDeg);

/** The last answer for each set of pictures, which many frames ask for again. */
const lastAnswers = new WeakMap<
  readonly LightningPicture[],
  { cellDeg: number; shown: readonly Lightning[] }
>();

/** The newest lightning in each cell of a map of this scale, and of that the strongest. The oldest comes first. */
export function shownLightning(
  pictures: readonly LightningPicture[],
  pxPerDeg: number,
): readonly Lightning[] {
  const cellDeg = lightningCellDeg(pxPerDeg);
  const last = lastAnswers.get(pictures);
  if (last?.cellDeg === cellDeg) return last.shown;
  const cells = new Map<number, Lightning>();
  for (const { minutesOld, lonDeg, latDeg, strength } of pictures) {
    if (minutesOld >= LIGHTNING_SHOWN_MINUTES) continue;
    for (let i = 0; i < lonDeg.length; i++) {
      const place = {
        lonDeg: lonDeg[i]!,
        latDeg: latDeg[i]!,
        strength: strength[i]!,
        minutesOld,
      };
      const key = cellOf(place.lonDeg, place.latDeg, cellDeg);
      const other = cells.get(key);
      if (
        other === undefined ||
        minutesOld < other.minutesOld ||
        (minutesOld === other.minutesOld && place.strength > other.strength)
      ) {
        cells.set(key, place);
      }
    }
  }
  const shown = [...cells.values()].sort(
    (a, b) => b.minutesOld - a.minutesOld || a.strength - b.strength,
  );
  lastAnswers.set(pictures, { cellDeg, shown });
  return shown;
}
