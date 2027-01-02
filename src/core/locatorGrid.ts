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
 * The grid by which radio amateurs say where they are (the Maidenhead Locator System): fields of 20° by 10° with two
 * letters, squares of 2° by 1° in them with two digits, and 24 by 24 parts of those with two small letters.
 */

import type { LonLat } from "./greatCircle";

export const LOCATOR_FIELD = { lonDeg: 20, latDeg: 10 } as const;
export const LOCATOR_SQUARE = { lonDeg: 2, latDeg: 1 } as const;
const PART_OF_SQUARE = 24;

const letter = (i: number, first: string): string => String.fromCharCode(first.charCodeAt(0) + i);

/** Two letters, as JO. Longitudes may be unwrapped. */
export function locatorField({ lonDeg, latDeg }: LonLat): string {
  const { east, north } = fromCorner({ lonDeg, latDeg });
  return (
    letter(Math.floor(east / LOCATOR_FIELD.lonDeg), "A") +
    letter(Math.floor(north / LOCATOR_FIELD.latDeg), "A")
  );
}

/** Two letters and two digits, as JO62. */
export function locatorSquare(at: LonLat): string {
  const { east, north } = fromCorner(at);
  return `${locatorField(at)}${Math.floor((east % LOCATOR_FIELD.lonDeg) / LOCATOR_SQUARE.lonDeg)}${Math.floor(
    north % LOCATOR_FIELD.latDeg,
  )}`;
}

/** All six signs, as JO62qm. */
export function locator(at: LonLat): string {
  const { east, north } = fromCorner(at);
  const part = (deg: number, sizeDeg: number): string =>
    letter(Math.floor(((deg % sizeDeg) / sizeDeg) * PART_OF_SQUARE), "a");
  return locatorSquare(at) + part(east, LOCATOR_SQUARE.lonDeg) + part(north, LOCATOR_SQUARE.latDeg);
}

/** Degrees from 180° W and the South Pole. The North Pole belongs to the squares below it. */
function fromCorner({ lonDeg, latDeg }: LonLat): { east: number; north: number } {
  return {
    east: (((lonDeg + 180) % 360) + 360) % 360,
    north: Math.min(180 - 1e-9, Math.max(0, latDeg + 90)),
  };
}
