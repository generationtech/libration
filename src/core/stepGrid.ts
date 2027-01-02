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
/** A map of the whole world as numbers, to say what its colors say at a place. */

/** From 180° W and 90° N on, row by row. Each is one more than its step; 0 is none. */
export type StepGrid<Kind extends string = string> = Readonly<{
  kind: Kind;
  width: number;
  height: number;
  steps: Uint8Array;
}>;

/** The step at a place, or null where the map shows nothing. */
export function stepAt(
  { width, height, steps }: StepGrid,
  { lonDeg, latDeg }: { readonly lonDeg: number; readonly latDeg: number },
): number | null {
  const east = (((lonDeg + 180) % 360) + 360) % 360;
  const column = Math.min(width - 1, Math.floor((east / 360) * width));
  const row = Math.min(height - 1, Math.max(0, Math.floor(((90 - latDeg) / 180) * height)));
  const step = steps[row * width + column] ?? 0;
  return step === 0 ? null : step - 1;
}
