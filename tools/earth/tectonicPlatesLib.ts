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

/** Turns the PB2002 plate boundaries into lines for the map. */

import type { MapLabel } from "../../src/core/mapLine";
import type { EarthLine } from "./earthMapFile";
import { joinLines } from "./joinLines";

/** Part of a boundary, seen from its start with the first plate on the left. */
export type PlateStep = {
  readonly STARTLONG: number;
  readonly STARTLAT: number;
  readonly FINALLONG: number;
  readonly FINALLAT: number;
  /** The plates' codes, with `/` between them where the second goes under the first, `\` for the reverse. */
  readonly PLATEBOUND: string;
  readonly STEPCLASS: string;
};

export type PlateOutline = {
  readonly properties: { readonly PlateName: string };
  readonly geometry:
    | { readonly type: "Polygon"; readonly coordinates: number[][][] }
    | { readonly type: "MultiPolygon"; readonly coordinates: number[][][][] };
};

const KIND_BY_CLASS: Readonly<Record<string, string>> = {
  // Ridges at sea, rifts on land.
  OSR: "spreading",
  CRB: "spreading",
  OTF: "transform",
  CTF: "transform",
  SUB: "subduction",
  OCB: "collision",
  CCB: "collision",
};

/** Lines go so that the plate that stays up is on the left of a subduction. */
export function joinPlateBoundaries(steps: readonly PlateStep[]): EarthLine[] {
  const pieces = steps.map((step): EarthLine => {
    const kind = KIND_BY_CLASS[step.STEPCLASS];
    if (kind === undefined) {
      throw new Error(`Unknown class of boundary: ${step.STEPCLASS}`);
    }
    const start = [step.STARTLONG, step.STARTLAT] as const;
    const end = [step.FINALLONG, step.FINALLAT] as const;
    const isTurned = kind === "subduction" && step.PLATEBOUND[2] === "\\";
    return { kind, lonLat: isTurned ? [...end, ...start] : [...start, ...end] };
  });
  const isDirected = (line: EarthLine): boolean => line.kind === "subduction";
  return [
    ...joinLines(pieces.filter((line) => !isDirected(line))),
    ...joinLines(pieces.filter(isDirected), { mayTurn: false }),
  ];
}

const NAME_GRID_DEG = 0.5;
const MIN_NAME_RADIUS_DEG = 1;

/** Each name where its plate is widest, the widest plate first. */
export function placePlateNames(
  plates: readonly PlateOutline[],
  lines: readonly EarthLine[],
): MapLabel[] {
  const edge = lines.flatMap(({ lonLat }) => pointsAlong(lonLat));
  const best = new Map<string, MapLabel>();
  for (const { properties, geometry } of plates) {
    const text = properties.PlateName;
    const rings = geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat();
    for (let latDeg = -90 + NAME_GRID_DEG; latDeg < 90; latDeg += NAME_GRID_DEG) {
      const crossings = crossingsAt(rings, latDeg + 1e-6);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const first = Math.ceil(crossings[i]! / NAME_GRID_DEG) * NAME_GRID_DEG;
        for (let lonDeg = first; lonDeg <= crossings[i + 1]!; lonDeg += NAME_GRID_DEG) {
          const known = best.get(text)?.radiusDeg ?? MIN_NAME_RADIUS_DEG;
          const radiusDeg = distanceDeg(edge, lonDeg, latDeg, known);
          if (radiusDeg > known) {
            best.set(text, { lonDeg, latDeg, radiusDeg: Math.round(radiusDeg * 100) / 100, text });
          }
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => b.radiusDeg - a.radiusDeg);
}

/** Where the rings cross a parallel, west to east: in and out by turns. */
function crossingsAt(rings: readonly number[][][], latDeg: number): number[] {
  return rings
    .flatMap((ring) =>
      ring.slice(1).flatMap(([lon1, lat1], i) => {
        const [lon0, lat0] = ring[i] as [number, number];
        return lat0 < latDeg === lat1! < latDeg
          ? []
          : [lon0 + ((lon1! - lon0) * (latDeg - lat0)) / (lat1! - lat0)];
      }),
    )
    .sort((a, b) => a - b);
}

/** To the nearest point of the edge or a pole, on the flat map. Gives up once it is `enough` or less. */
function distanceDeg(
  edge: readonly (readonly [number, number])[],
  lonDeg: number,
  latDeg: number,
  enough: number,
): number {
  let nearest = 90 - Math.abs(latDeg);
  for (const [lon, lat] of edge) {
    const apart = Math.abs(lon - lonDeg) % 360;
    nearest = Math.min(nearest, Math.hypot(Math.min(apart, 360 - apart), lat - latDeg));
    if (nearest <= enough) {
      break;
    }
  }
  return nearest;
}

/** The points of a line, and more between those far apart. */
function pointsAlong(lonLat: readonly number[]): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < lonLat.length; i += 2) {
    const [lon, lat] = [lonLat[i]!, lonLat[i + 1]!];
    const [lon0, lat0] = i === 0 ? [lon, lat] : [lonLat[i - 2]!, lonLat[i - 1]!];
    const count = Math.max(1, Math.ceil(Math.hypot(lon - lon0, lat - lat0) / NAME_GRID_DEG));
    for (let k = 1; k <= count; k++) {
      points.push([lon0 + ((lon - lon0) * k) / count, lat0 + ((lat - lat0) * k) / count]);
    }
  }
  return points;
}
