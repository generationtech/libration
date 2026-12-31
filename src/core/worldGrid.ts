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

/** A number for every whole degree of the world. */

export const WORLD_GRID_COLUMNS = 360;
export const WORLD_GRID_ROWS = 181;

/** By rows from the north pole, each from 180° W eastward. */
export type WorldGrid = {
  readonly values: Uint8Array;
};

export function worldGridIndex(lonDeg: number, latDeg: number): number {
  const column = (((lonDeg + 180) % WORLD_GRID_COLUMNS) + WORLD_GRID_COLUMNS) % WORLD_GRID_COLUMNS;
  return (90 - latDeg) * WORLD_GRID_COLUMNS + column;
}
