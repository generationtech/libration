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
 * The International Date Line as it is usually drawn, and the clock kept at sea on either side of it.
 *
 * No treaty fixes the line. These are the corners of the one in Natural Earth (public domain), as the
 * three areas where it leaves 180°.
 */

import { canonicalLongitudeDeg } from "./longitudeContinuity";

type Corner = readonly [lonDeg: number, latDeg: number];

/** East of 180°, but keeping the date of Asia: Kiribati, Tokelau, Samoa, and Tonga; and Chukotka. */
const DATE_OF_ASIA: readonly (readonly Corner[])[] = [
  [
    [-180, -2.51],
    [-158.49, -2.51],
    [-158.49, -0.23],
    [-160.64, 1.5],
    [-160.64, 4.94],
    [-155.53, 4.94],
    [-150, -9.91],
    [-150, -11.65],
    [-154.57, -11.65],
    [-156.08, -5.84],
    [-169.4, -5.84],
    [-170.99, -9.43],
    [-171.29, -11.06],
    [-171, -13.97],
    [-171.24, -14.43],
    [-172.5, -15],
    [-172.5, -45],
    [-180, -51.01],
  ],
  [
    [-180, 75],
    [-173.66, 71.24],
    [-169, 68],
    [-169, 65.5],
    [-174.43, 62.7],
    [-180, 59.5],
  ],
];

/** West of 180°, but keeping the date of America: the last of the Aleutian Islands. */
const DATE_OF_AMERICA: readonly Corner[] = [
  [180, 59.5],
  [174.78, 56.23],
  [170, 53],
  [180, 48],
];

/** South of this, a place without a zone may be ice as well as sea, and nobody keeps a clock there. */
const ANTARCTIC_LAT_DEG = -60;

/**
 * UTC offset of a ship's clock: the whole hour nearest its longitude, counted from its side of the date
 * line. Null where no clock is kept.
 */
export function seaOffsetHours({
  lonDeg,
  latDeg,
}: {
  readonly lonDeg: number;
  readonly latDeg: number;
}): number | null {
  if (latDeg < ANTARCTIC_LAT_DEG) {
    return null;
  }
  const lon = canonicalLongitudeDeg(lonDeg);
  let turned = lon;
  if (lon <= -150 && DATE_OF_ASIA.some((corners) => isInside(corners, lon, latDeg))) {
    turned = lon + 360;
  } else if (lon >= 170 && isInside(DATE_OF_AMERICA, lon, latDeg)) {
    turned = lon - 360;
  }
  // No clock is further than this from UTC. Adding zero turns -0 into 0.
  return Math.max(-12, Math.min(14, Math.round(turned / 15))) + 0;
}

function isInside(corners: readonly Corner[], lonDeg: number, latDeg: number): boolean {
  let inside = false;
  corners.forEach(([x1, y1], i) => {
    const [x0, y0] = corners[(i + corners.length - 1) % corners.length]!;
    if (y0 > latDeg !== y1 > latDeg && lonDeg < x0 + ((latDeg - y0) / (y1 - y0)) * (x1 - x0)) {
      inside = !inside;
    }
  });
  return inside;
}
