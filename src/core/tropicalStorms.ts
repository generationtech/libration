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
/** Tropical storms: what is known of each, how strong it is, and where it is at an instant. */

import { distanceKm, type LonLat } from "./greatCircle";
import { nearestEquivalentLongitudeDeg } from "./longitudeContinuity";

/** How far winds of a strength reach, in nautical miles, to the north-east, south-east, south-west, and north-west. */
export type StormQuadrants = readonly [number, number, number, number];

/** For winds of 34, 50, and 64 knots. */
export type StormReach = readonly [StormQuadrants, StormQuadrants, StormQuadrants];

/** Where a storm is at one time. Longitudes are unwrapped along a path. */
export type StormFix = LonLat & {
  readonly timeMs: number;
  /** The strongest wind, as the mean of one minute. */
  readonly windKt: number;
  /** Null when not known. */
  readonly pressureHpa: number | null;
  readonly reach: StormReach | null;
};

export type Storm = {
  readonly id: string;
  readonly name: string;
  /** Every place it is known to have been, in order. At a past time this goes on beyond it. */
  readonly track: readonly StormFix[];
  /** The official forecast of the bulletin. */
  readonly forecast: readonly StormFix[];
  /** When the bulletin of the forecast is from; null when there is no forecast. */
  readonly issuedMs: number | null;
  /** Whether its track is complete. */
  readonly isOver: boolean;
};

export const STORM_STRENGTHS = [
  "depression",
  "storm",
  "category1",
  "category2",
  "category3",
  "category4",
  "category5",
] as const;

export type StormStrength = (typeof STORM_STRENGTHS)[number];

/** The least wind of each but the first, on the Saffir–Simpson scale. */
const STRONGER_FROM_KT = [34, 64, 83, 96, 113, 137] as const;

/** Of a tropical storm. */
export const GALE_KT = STRONGER_FROM_KT[0];

const KM_PER_KNOT = 1.852;
const HOUR_MS = 3_600_000;

/** Winds are given in steps of five knots, and some sources blur that by converting. */
export function roundedWindKt(windKt: number): number {
  return Math.round(windKt / 5) * 5;
}

export function stormStrength(windKt: number): StormStrength {
  const wind = roundedWindKt(windKt);
  return STORM_STRENGTHS[STRONGER_FROM_KT.filter((from) => wind >= from).length]!;
}

export function stormCategory(strength: StormStrength): number {
  return Math.max(0, STORM_STRENGTHS.indexOf(strength) - 1);
}

/** What such a storm is called in that part of the world: "Typhoon". */
export function stormKind({ lonDeg, latDeg, windKt }: StormFix): string {
  const strength = stormStrength(windKt);
  if (strength === "depression") return "Tropical depression";
  if (strength === "storm") return "Tropical storm";
  const lon = ((lonDeg % 360) + 360) % 360;
  if (latDeg < 0 || (lon >= 30 && lon < 100)) return "Cyclone";
  return lon >= 100 && lon <= 180 ? "Typhoon" : "Hurricane";
}

/** A storm may have no forecast, and its last known place counts until the next bulletin is due. */
const BULLETIN_LASTS_MS = 12 * HOUR_MS;

/** When the storm is there: from its first known place to its last one, or to the end of its forecast. */
export function stormSpan({ track, forecast, isOver }: Storm): { fromMs: number; toMs: number } {
  const lastMs = track[track.length - 1]?.timeMs ?? -Infinity;
  return {
    fromMs: track[0]?.timeMs ?? Infinity,
    toMs: isOver
      ? lastMs
      : Math.max(lastMs + BULLETIN_LASTS_MS, forecast[forecast.length - 1]?.timeMs ?? -Infinity),
  };
}

/** Where the storm is at an instant: where it was known to be, or else where its forecast has it. Null when it is not there. */
export function stormAt(storm: Storm, utcMs: number): StormFix | null {
  const { fromMs, toMs } = stormSpan(storm);
  return utcMs >= fromMs && utcMs <= toMs ? fixAt(knownPath(storm), utcMs) : null;
}

/** The track, and the part of the forecast after it. */
export function knownPath({ track, forecast, isOver }: Storm): readonly StormFix[] {
  const lastMs = track[track.length - 1]?.timeMs ?? -Infinity;
  const after = isOver ? [] : forecast.filter(({ timeMs }) => timeMs > lastMs);
  return after.length === 0 ? track : unwrapPath([...track, ...after]);
}

/** Makes longitudes go on past 180° rather than jump. */
export function unwrapPath<P extends LonLat>(points: readonly P[], nearDeg?: number): P[] {
  let near = nearDeg ?? points[0]?.lonDeg ?? 0;
  return points.map((point) => {
    near = nearestEquivalentLongitudeDeg(point.lonDeg, near);
    return { ...point, lonDeg: near };
  });
}

/** The place on a path at an instant, on a smooth curve through its points. Held at the ends. */
export function fixAt(path: readonly StormFix[], utcMs: number): StormFix | null {
  const next = path.findIndex(({ timeMs }) => timeMs >= utcMs);
  if (path.length === 0) return null;
  if (next === 0) return { ...path[0]!, timeMs: utcMs };
  if (next < 0) return { ...path[path.length - 1]!, timeMs: utcMs };
  const a = path[next - 1]!;
  const b = path[next]!;
  const t = (utcMs - a.timeMs) / (b.timeMs - a.timeMs);
  const at = curvePoint(path, next, t);
  const mix = (from: number, to: number): number => from + (to - from) * t;
  return {
    ...at,
    timeMs: utcMs,
    windKt: mix(a.windKt, b.windKt),
    pressureHpa:
      a.pressureHpa !== null && b.pressureHpa !== null ? mix(a.pressureHpa, b.pressureHpa) : a.pressureHpa,
    reach:
      a.reach && b.reach
        ? (a.reach.map((quadrants, i) =>
            quadrants.map((nm, k) => mix(nm, b.reach![i]![k]!)),
          ) as unknown as StormReach)
        : a.reach,
  };
}

/** The point a fraction of the way from the point before `next` to it. */
export function curvePoint(
  path: readonly (LonLat & { readonly timeMs: number })[],
  next: number,
  t: number,
): LonLat {
  const a = path[next - 1]!;
  const b = path[next]!;
  const spanMs = b.timeMs - a.timeMs;
  /** What the curve does at a point: as the points on both sides of it do. */
  const slope = (i: number, of: (p: LonLat) => number): number => {
    const before = path[Math.max(0, i - 1)]!;
    const after = path[Math.min(path.length - 1, i + 1)]!;
    return ((of(after) - of(before)) / (after.timeMs - before.timeMs)) * spanMs;
  };
  const t2 = t * t;
  const t3 = t2 * t;
  const along = (of: (p: LonLat) => number): number =>
    (2 * t3 - 3 * t2 + 1) * of(a) +
    (t3 - 2 * t2 + t) * slope(next - 1, of) +
    (3 * t2 - 2 * t3) * of(b) +
    (t3 - t2) * slope(next, of);
  return { lonDeg: along(({ lonDeg }) => lonDeg), latDeg: along(({ latDeg }) => latDeg) };
}

/** The path from one instant to another, close enough together to look like a curve. */
export function pathBetween(
  path: readonly StormFix[],
  fromMs: number,
  toMs: number,
  stepMs = HOUR_MS,
): StormFix[] {
  const first = path[0];
  const last = path[path.length - 1];
  if (!first || !last) return [];
  const from = Math.max(fromMs, first.timeMs);
  const to = Math.min(toMs, last.timeMs);
  if (!(to > from)) return [];
  const times = [from];
  for (let ms = Math.floor(from / stepMs + 1) * stepMs; ms < to; ms += stepMs) times.push(ms);
  times.push(to);
  return times.map((ms) => fixAt(path, ms)!);
}

export type StormText = {
  readonly name: string;
  readonly strength: string | null;
  /** What is known of it besides. */
  readonly details: readonly string[];
};

/** The name of a storm that never got one. */
export const UNNAMED_STORM = "Unnamed";

export function stormName(storm: Storm, at: StormFix): string {
  const kind = stormKind(at);
  return storm.name === UNNAMED_STORM ? `${UNNAMED_STORM} ${kind.toLowerCase()}` : `${kind} ${storm.name}`;
}

/** What a click on a storm says. */
export function describeStorm(storm: Storm, at: StormFix): StormText {
  const wind = roundedWindKt(at.windKt);
  const category = stormCategory(stormStrength(at.windKt));
  const lastKnownMs = storm.track[storm.track.length - 1]?.timeMs ?? -Infinity;
  return {
    name: stormName(storm, at),
    strength: category > 0 ? `Category ${category}` : null,
    details: [
      `Winds of ${wind} knots, ${Math.round((wind * KM_PER_KNOT) / 5) * 5} km/h`,
      ...(at.timeMs > lastKnownMs + 6 * HOUR_MS ? ["Where its forecast has it at this time"] : []),
      ...(storm.issuedMs === null ? [] : [`Bulletin of ${utcHour(storm.issuedMs)}`]),
      ...(storm.isOver ? [] : ["Not a warning service"]),
    ],
  };
}

const hourFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

/** "7 Dec, 06:00 UTC". */
export function utcHour(utcMs: number): string {
  return `${hourFormat.format(utcMs)} UTC`;
}

/** The storm whose middle is nearest to a place, if it is that near. */
export function stormNear<S extends { readonly at: LonLat }>(
  storms: readonly S[],
  place: LonLat,
  withinDeg: number,
): S | null {
  const withinKm = withinDeg * 111;
  let best: S | null = null;
  let bestKm = withinKm;
  for (const storm of storms) {
    const km = distanceKm(storm.at, place);
    if (km <= bestKm) {
      best = storm;
      bestKm = km;
    }
  }
  return best;
}
