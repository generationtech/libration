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

/** Writes the bundled maps of Earth. `src/core/earthMap.ts` reads them and describes the format. */

import { gzipSync } from "node:zlib";
import type { EarthMapHeader, MapPlace } from "../../src/core/earthMap";
import type { MapLabel } from "../../src/core/mapLine";
import { simplifyLine } from "../../src/core/simplifyLine";
import { createVarintWriter } from "../../src/core/varint";

/** 0.01°, which is half a screen pixel at the camera's closest. */
const STEPS_PER_DEG = 100;

export type EarthLine = {
  readonly kind: string;
  /** Longitudes and latitudes in pairs. */
  readonly lonLat: readonly number[];
};

export function encodeEarthMap(
  lines: readonly EarthLine[],
  labels: readonly MapLabel[] = [],
  places: readonly MapPlace[] = [],
): Uint8Array {
  const kinds = [...new Set(lines.map((line) => line.kind))].sort();
  const header: EarthMapHeader = {
    stepsPerDeg: STEPS_PER_DEG,
    kinds,
    labels,
    ...(places.length > 0 ? { places: places.map(placeEntry) } : {}),
  };
  const { bytes, write, writeSigned } = createVarintWriter([
    ...new TextEncoder().encode(`${JSON.stringify(header)}\n`),
  ]);
  const steps = lines.map(({ kind, lonLat }) => ({
    kind: kinds.indexOf(kind),
    points: withoutRepeats(simplifyLine(lonLat, 1 / STEPS_PER_DEG).map((v) => Math.round(v * STEPS_PER_DEG))),
  })).filter(({ points }) => points.length > 2);
  write(steps.length);
  let x = 0;
  let y = 0;
  for (const { kind, points } of steps) {
    write(kind);
    write(points.length / 2);
    for (let i = 0; i < points.length; i += 2) {
      writeSigned(points[i]! - x);
      writeSigned(points[i + 1]! - y);
      x = points[i]!;
      y = points[i + 1]!;
    }
  }
  return Uint8Array.from(bytes);
}

export function zipEarthMap(
  lines: readonly EarthLine[],
  labels?: readonly MapLabel[],
  places?: readonly MapPlace[],
): Uint8Array {
  return gzipSync(encodeEarthMap(lines, labels, places), { level: 9 });
}

function placeEntry(place: MapPlace): NonNullable<EarthMapHeader["places"]>[number] {
  const at = (deg: number) => Math.round(deg * STEPS_PER_DEG) / STEPS_PER_DEG;
  const entry = [place.name, at(place.lonDeg), at(place.latDeg), place.minZoom] as const;
  return place.isCapital ? [...entry, 1] : entry;
}

function withoutRepeats(points: readonly number[]): number[] {
  return points.filter((_, i) => {
    const at = i - (i % 2);
    return at === 0 || points[at] !== points[at - 2] || points[at + 1] !== points[at - 1];
  });
}
