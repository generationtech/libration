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
 * Where on Earth the Moon is on the horizon, and where it stands in a dark sky.
 *
 * Both are caps of a sphere. The Moon is up within 90° of the point beneath it. Moonlight can take
 * part where the Sun is also below {@link MOONLIGHT_NIGHT_ELIGIBILITY_START_DEG}, which is within 84°
 * of the point opposite the Sun. The area where both hold is where two caps overlap, and that is
 * convex, so its edge is at most one arc of each circle.
 *
 * Altitudes are of the Moon's centre from the Earth's centre, without refraction. For the Moon,
 * parallax and refraction nearly cancel: almanac moonrise falls within about 0.2° of this line.
 */

import { MOONLIGHT_NIGHT_ELIGIBILITY_START_DEG } from "./lunarIllumination";

const DEG = Math.PI / 180;
const STEP_DEG = 2;
/** Near a pole a small step along a circle crosses many meridians, so it is divided until it does not. */
const MAX_LONGITUDE_STEP_DEG = 8;
const MAX_SUBDIVISIONS = 10;

export type LatLonDeg = { readonly latDeg: number; readonly lonDeg: number };

/** The two halves of the lunar horizon. Longitudes run on past ±180° and do not jump. */
export type LunarHorizonCurves = {
  /** Where the Moon is rising: west of the point beneath it. */
  readonly moonrise: readonly LatLonDeg[];
  /** Where the Moon is setting: east of the point beneath it. */
  readonly moonset: readonly LatLonDeg[];
};

/** The outline of an area on the sphere, not closed, with longitudes that do not jump. */
export type SphericalArea = {
  readonly ring: readonly LatLonDeg[];
  /** The pole inside the area, when there is one; the ring then goes once around the Earth. */
  readonly pole: "north" | "south" | null;
};

function shortDeltaDeg(from: number, to: number): number {
  return ((((to - from + 180) % 360) + 360) % 360) - 180;
}

function altitudeDeg(at: LatLonDeg, beneath: LatLonDeg): number {
  const sine =
    Math.sin(at.latDeg * DEG) * Math.sin(beneath.latDeg * DEG) +
    Math.cos(at.latDeg * DEG) *
      Math.cos(beneath.latDeg * DEG) *
      Math.cos((at.lonDeg - beneath.lonDeg) * DEG);
  return Math.asin(Math.max(-1, Math.min(1, sine))) / DEG;
}

/** The point a given distance from `center`, in the direction `bearingDeg` clockwise from north. */
function pointOnCircle(center: LatLonDeg, radiusDeg: number, bearingDeg: number): LatLonDeg {
  const lat = center.latDeg * DEG;
  const r = radiusDeg * DEG;
  const b = bearingDeg * DEG;
  const sinLat = Math.max(
    -1,
    Math.min(1, Math.sin(lat) * Math.cos(r) + Math.cos(lat) * Math.sin(r) * Math.cos(b)),
  );
  const dLon = Math.atan2(
    Math.sin(b) * Math.sin(r) * Math.cos(lat),
    Math.cos(r) - Math.sin(lat) * sinLat,
  );
  return { latDeg: Math.asin(sinLat) / DEG, lonDeg: center.lonDeg + dLon / DEG };
}

function sampleArc(
  center: LatLonDeg,
  radiusDeg: number,
  fromBearing: number,
  toBearing: number,
): LatLonDeg[] {
  const at = (b: number) => pointOnCircle(center, radiusDeg, b);
  const steps = Math.max(1, Math.ceil((toBearing - fromBearing) / STEP_DEG));
  const out: LatLonDeg[] = [at(fromBearing)];
  const append = (b0: number, p0: LatLonDeg, b1: number, p1: LatLonDeg, depth: number): void => {
    const wide = Math.abs(shortDeltaDeg(p0.lonDeg, p1.lonDeg)) > MAX_LONGITUDE_STEP_DEG;
    if (wide && depth < MAX_SUBDIVISIONS) {
      const mid = (b0 + b1) / 2;
      const p = at(mid);
      append(b0, p0, mid, p, depth + 1);
      append(mid, p, b1, p1, depth + 1);
      return;
    }
    out.push(p1);
  };
  for (let i = 0; i < steps; i += 1) {
    const b0 = fromBearing + ((toBearing - fromBearing) * i) / steps;
    const b1 = fromBearing + ((toBearing - fromBearing) * (i + 1)) / steps;
    append(b0, at(b0), b1, at(b1), 0);
  }
  return out;
}

function unwrapped(points: readonly LatLonDeg[]): LatLonDeg[] {
  const out: LatLonDeg[] = [];
  for (const p of points) {
    const previous = out[out.length - 1];
    out.push(
      previous
        ? {
            latDeg: p.latDeg,
            lonDeg: previous.lonDeg + shortDeltaDeg(previous.lonDeg, p.lonDeg),
          }
        : p,
    );
  }
  return out;
}

export function lunarHorizonCurves(sublunar: LatLonDeg): LunarHorizonCurves {
  return {
    moonset: unwrapped(sampleArc(sublunar, 90, 0, 180)),
    moonrise: unwrapped(sampleArc(sublunar, 90, 180, 360)),
  };
}

type Arc = { readonly from: number; readonly to: number };

/** The bearings at which a circle runs inside another cap: all of them, none, or one arc. */
function arcInside(isInside: (bearing: number) => boolean): Arc | "all" | "none" {
  const count = 360 / STEP_DEG;
  const inside = Array.from({ length: count }, (_, i) => isInside(i * STEP_DEG));
  const first = inside.findIndex((v, i) => v && !inside[(i + count - 1) % count]);
  if (first < 0) {
    return inside[0] ? "all" : "none";
  }
  let length = 1;
  while (inside[(first + length) % count]) {
    length += 1;
  }
  const edge = (inBearing: number, outBearing: number): number => {
    let a = inBearing;
    let b = outBearing;
    for (let i = 0; i < 24; i += 1) {
      const mid = (a + b) / 2;
      if (isInside(mid)) {
        a = mid;
      } else {
        b = mid;
      }
    }
    return a;
  };
  const start = first * STEP_DEG;
  const end = (first + length - 1) * STEP_DEG;
  return { from: edge(start, start - STEP_DEG), to: edge(end, end + STEP_DEG) };
}

/**
 * Where the Moon is up and the Sun is far enough down for the map's moonlight to begin.
 * Null when there is no such place, as around a new Moon.
 */
export function moonlitNightArea(sublunar: LatLonDeg, subsolar: LatLonDeg): SphericalArea | null {
  const antisolar: LatLonDeg = { latDeg: -subsolar.latDeg, lonDeg: subsolar.lonDeg + 180 };
  const nightRadius = 90 + MOONLIGHT_NIGHT_ELIGIBILITY_START_DEG;
  const isNight = (p: LatLonDeg) =>
    altitudeDeg(p, subsolar) < MOONLIGHT_NIGHT_ELIGIBILITY_START_DEG;
  const isMoonUp = (p: LatLonDeg) => altitudeDeg(p, sublunar) > 0;

  const horizonAtNight = arcInside((b) => isNight(pointOnCircle(sublunar, 90, b)));
  const nightEdgeMoonUp = arcInside((b) => isMoonUp(pointOnCircle(antisolar, nightRadius, b)));

  let points: LatLonDeg[];
  if (typeof horizonAtNight === "object" && typeof nightEdgeMoonUp === "object") {
    // Both circles run clockwise around their caps, so one arc ends where the other begins.
    points = [
      ...sampleArc(sublunar, 90, horizonAtNight.from, horizonAtNight.to),
      ...sampleArc(antisolar, nightRadius, nightEdgeMoonUp.from, nightEdgeMoonUp.to),
    ];
  } else if (nightEdgeMoonUp === "all") {
    points = sampleArc(antisolar, nightRadius, 0, 360).slice(0, -1);
  } else {
    return null;
  }

  const ring = unwrapped(points);
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  const turn = last.lonDeg + shortDeltaDeg(last.lonDeg, first.lonDeg) - first.lonDeg;
  // Clockwise around the north pole is westward; around the south pole it is eastward.
  return { ring, pole: turn < -180 ? "north" : turn > 180 ? "south" : null };
}
