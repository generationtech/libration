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
 * How high Sun and Moon would raise a still sea that covered the whole Earth and followed them at once. This is the
 * size of their pull, not the water at a coast, which depends on the shape of the seas.
 */

import { gridContours } from "./gridContours";
import type { LonLat } from "./greatCircle";
import { createMapLine, type MapLine } from "./mapLine";
import type { SmoothGrid } from "./smoothGrid";
import { moonDistanceKm, moonEclipticLongitudeDeg, sublunarPoint } from "./sublunarPoint";
import { subsolarPoint, sunDistanceAu, sunEclipticLongitudeDeg } from "./subsolarPoint";

const RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
const AU_KM = 149_597_870.7;
/** In masses of the Earth. */
const MOON_MASS = 1 / 81.3006;
const SUN_MASS = 332_946;

/** Of the grid on which the lines are found. */
const GRID_DEG = 2;
/** From one line to the next. */
export const TIDAL_PULL_STEP_CM = 10;
/** Moon at its nearest, Sun at its nearest, and both in line make about 62 cm. */
const HIGHEST_LINE_CM = 60;
/** The pattern turns with the Moon; its shape changes so slowly that it is worked out this often. */
const SHAPE_KEPT_MS = 10 * 60_000;

export type TidalForces = {
  readonly moon: LonLat;
  readonly sun: LonLat;
  /** What each raises at the place beneath it, by itself. */
  readonly moonCm: number;
  readonly sunCm: number;
};

export function tidalForces(utcMs: number): TidalForces {
  return {
    moon: sublunarPoint(utcMs),
    sun: subsolarPoint(utcMs),
    moonCm: raisedCm(MOON_MASS, moonDistanceKm(utcMs)),
    sunCm: raisedCm(SUN_MASS, sunDistanceAu(utcMs) * AU_KM),
  };
}

const raisedCm = (mass: number, distanceKm: number): number =>
  mass * (EARTH_RADIUS_KM / distanceKm) ** 3 * EARTH_RADIUS_KM * 100_000;

/** Above or below the sea without Sun and Moon. */
export function tidalHeightCm({ moon, sun, moonCm, sunCm }: TidalForces, at: LonLat): number {
  return moonCm * shape(cosBetween(moon, at)) + sunCm * shape(cosBetween(sun, at));
}

/** 1 beneath a body and opposite it, −1/2 halfway between. */
const shape = (cos: number): number => (3 * cos * cos - 1) / 2;

const cosBetween = (a: LonLat, b: LonLat): number =>
  Math.sin(a.latDeg * RAD) * Math.sin(b.latDeg * RAD) +
  Math.cos(a.latDeg * RAD) * Math.cos(b.latDeg * RAD) * Math.cos((a.lonDeg - b.lonDeg) * RAD);

export type TidalPeak = LonLat & { readonly cm: number };

/** The two highest places. They are opposite each other, on the great circle through Sun and Moon. */
export function tidalPeaks({ moon, sun, moonCm, sunCm }: TidalForces): readonly [TidalPeak, TidalPeak] {
  const m = vectorOf(moon);
  const s = vectorOf(sun);
  const cos = m[0] * s[0] + m[1] * s[1] + m[2] * s[2];
  const apart = Math.acos(Math.max(-1, Math.min(1, cos)));
  // From the Moon toward the Sun, or away from it where the other side of the Earth is nearer.
  const toward = Math.atan2(sunCm * Math.sin(2 * apart), moonCm + sunCm * Math.cos(2 * apart)) / 2;
  const sin = Math.sin(apart);
  const peak =
    sin < 1e-9
      ? m
      : m.map((x, i) => (Math.sin(apart - toward) * x + Math.sin(toward) * s[i]!) / sin);
  const top: LonLat = {
    lonDeg: Math.atan2(peak[1]!, peak[0]!) / RAD,
    latDeg: Math.asin(Math.max(-1, Math.min(1, peak[2]!))) / RAD,
  };
  const opposite = { lonDeg: top.lonDeg > 0 ? top.lonDeg - 180 : top.lonDeg + 180, latDeg: -top.latDeg };
  const cm = tidalHeightCm({ moon, sun, moonCm, sunCm }, top);
  return [
    { ...top, cm },
    { ...opposite, cm },
  ];
}

const vectorOf = ({ lonDeg, latDeg }: LonLat): readonly [number, number, number] => [
  Math.cos(latDeg * RAD) * Math.cos(lonDeg * RAD),
  Math.cos(latDeg * RAD) * Math.sin(lonDeg * RAD),
  Math.sin(latDeg * RAD),
];

/** With the angle between Sun and Moon within about 23° of in line, or of a right angle. */
const CLEARLY = Math.cos(45 * RAD);

/** Spring tides come with the new and the full Moon, neap tides with the half Moon. */
export function tidalPhaseText(utcMs: number): string {
  const apart = (moonEclipticLongitudeDeg(utcMs) - sunEclipticLongitudeDeg(utcMs)) * RAD;
  const inLine = Math.cos(2 * apart);
  if (inLine > CLEARLY) return "Spring tides";
  if (inLine < -CLEARLY) return "Neap tides";
  // The angle grows all the time, so the next of the two is known from the quarter it is in.
  return Math.sin(2 * apart) > 0 ? "Toward neap tides" : "Toward spring tides";
}

export type TidalContour = { readonly cm: number; readonly lines: readonly MapLine[] };

export type TidalPull = {
  /** With longitudes counted from the Moon. 0 comes first. */
  readonly contours: readonly TidalContour[];
  readonly moon: LonLat;
  readonly sun: LonLat;
  readonly peaks: readonly [TidalPeak, TidalPeak];
  readonly phase: string;
};

/** One is made for each layer: it keeps the shape of the lines from one frame to the next. */
export function createTidalPull(): (utcMs: number) => TidalPull {
  let kept: { at: number; contours: readonly TidalContour[] } | null = null;
  return (utcMs) => {
    const at = Math.round(utcMs / SHAPE_KEPT_MS);
    if (kept?.at !== at) {
      kept = { at, contours: contoursOf(tidalForces(at * SHAPE_KEPT_MS)) };
    }
    const forces = tidalForces(utcMs);
    return {
      contours: kept.contours,
      moon: forces.moon,
      sun: forces.sun,
      peaks: tidalPeaks(forces),
      phase: tidalPhaseText(utcMs),
    };
  };
}

function contoursOf(forces: TidalForces): TidalContour[] {
  const grid = gridOf({
    ...forces,
    moon: { lonDeg: 0, latDeg: forces.moon.latDeg },
    sun: { lonDeg: forces.sun.lonDeg - forces.moon.lonDeg, latDeg: forces.sun.latDeg },
  });
  const contours: TidalContour[] = [];
  for (let cm = 0; cm <= HIGHEST_LINE_CM; cm += TIDAL_PULL_STEP_CM) {
    const lines = gridContours(grid, cm).map(createMapLine);
    if (lines.length > 0) contours.push({ cm, lines });
  }
  return contours;
}

function gridOf(forces: TidalForces): SmoothGrid {
  const width = 360 / GRID_DEG;
  const height = 180 / GRID_DEG + 1;
  const values = new Float32Array(width * height);
  let i = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      values[i++] = tidalHeightCm(forces, {
        lonDeg: column * GRID_DEG - 180,
        latDeg: 90 - row * GRID_DEG,
      });
    }
  }
  return { width, height, values };
}

/** For a place on the map. */
export function tidalPullText(utcMs: number, at: LonLat): string {
  const cm = Math.round(tidalHeightCm(tidalForces(utcMs), at));
  return `Tide pull: ${cm > 0 ? "+" : cm < 0 ? "−" : ""}${Math.abs(cm)} cm`;
}
