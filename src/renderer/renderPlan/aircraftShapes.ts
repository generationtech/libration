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
/** Aircraft from above, and how they are turned on the map. */

import type { PathBuilder } from "./pathBuilder";

/** An outline pointing up, one unit from its middle to its nose. */
export type AircraftShape = readonly (readonly [x: number, y: number])[];

/** From its right side alone, nose to tail. */
function mirrored(half: AircraftShape): AircraftShape {
  return [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y] as const),
  ];
}

export const AIRLINER = mirrored([
  [0, -1],
  [0.09, -0.86],
  [0.12, -0.62],
  [0.12, -0.26],
  [0.94, 0.3],
  [0.94, 0.45],
  [0.12, 0.22],
  [0.09, 0.62],
  [0.36, 0.84],
  [0.36, 0.96],
  [0, 0.86],
]);

/** With straight wings. */
export const LIGHT_AIRCRAFT = mirrored([
  [0, -0.8],
  [0.13, -0.6],
  [0.14, -0.32],
  [1, -0.26],
  [1, 0.04],
  [0.14, 0.08],
  [0.09, 0.6],
  [0.4, 0.66],
  [0.4, 0.88],
  [0, 0.84],
]);

/** Its four blades, and its tail between two of them. */
export const HELICOPTER = mirrored([
  [0, -0.3],
  [0.62, -0.94],
  [0.8, -0.76],
  [0.22, -0.1],
  [0.8, 0.5],
  [0.62, 0.68],
  [0.1, 0.18],
  [0.08, 0.86],
  [0.26, 0.92],
  [0.26, 1.08],
  [0, 1.08],
]);

/** All that is left of an aircraft when it is a few pixels long. */
export const DART = mirrored([
  [0, -1.1],
  [0.78, 0.9],
  [0, 0.5],
]);

/** When it is not known which way it flies. */
export const DIAMOND = mirrored([
  [0, -0.7],
  [0.7, 0],
  [0, 0.7],
]);

export function addTurnedShape(
  path: PathBuilder,
  shape: AircraftShape,
  x: number,
  y: number,
  radiusPx: number,
  angle: number,
): void {
  const cos = Math.cos(angle) * radiusPx;
  const sin = Math.sin(angle) * radiusPx;
  for (let i = 0; i < shape.length; i++) {
    const [right, down] = shape[i]!;
    const toX = x + right * cos - down * sin;
    const toY = y + right * sin + down * cos;
    if (i === 0) {
      path.moveTo(toX, toY);
    } else {
      path.lineTo(toX, toY);
    }
  }
  path.closePath();
}

/** Clockwise from up, in radians. The map stretches east and west away from the equator, and headings with it. */
export function screenHeading(headingDeg: number | null, latDeg: number): number | null {
  if (headingDeg === null) {
    return null;
  }
  const heading = (headingDeg * Math.PI) / 180;
  const stretch = 1 / Math.max(0.01, Math.cos((latDeg * Math.PI) / 180));
  return Math.atan2(Math.sin(heading) * stretch, Math.cos(heading));
}
