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

/** The shortest way over a round Earth from one point to another. */

export type LonLat = { readonly lonDeg: number; readonly latDeg: number };

const RAD = Math.PI / 180;

/** The way to set out from `from`, clockwise from north, 0 to 360. */
export function initialBearingDeg(from: LonLat, to: LonLat): number {
  const east = (to.lonDeg - from.lonDeg) * RAD;
  const lat0 = from.latDeg * RAD;
  const lat1 = to.latDeg * RAD;
  const y = Math.sin(east) * Math.cos(lat1);
  const x = Math.cos(lat0) * Math.sin(lat1) - Math.sin(lat0) * Math.cos(lat1) * Math.cos(east);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
