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
/** The paths that the runs of an ensemble give to storms, those of today and those that may yet form. */

import { distanceKm, type LonLat } from "./greatCircle";
import { curvePoint, GALE_KT, unwrapPath, utcHour, type StormText } from "./tropicalStorms";

export type StormRunPoint = LonLat & { readonly timeMs: number; readonly windKt: number };

/** One run's path of one storm, in order of time. Longitudes are unwrapped. */
export type StormRun = readonly StormRunPoint[];

/** The paths of one storm. Runs in which there is no such storm have none. */
export type StormRunGroup = {
  readonly id: string;
  /** Not there yet, or not yet a storm: only the model has it. */
  readonly isForming: boolean;
  readonly runs: readonly StormRun[];
};

export type StormRuns = {
  /** When the runs start from. */
  readonly startMs: number;
  /** How many runs there are, whether or not they have a storm. */
  readonly runCount: number;
  readonly groups: readonly StormRunGroup[];
};

/** A storm that may form, where it becomes a tropical storm in the middle one of the runs. */
export type FormingStorm = LonLat & {
  readonly id: string;
  /** The share of the runs that make it a tropical storm, 0 to 1. */
  readonly chance: number;
  /** When it becomes one, likewise. */
  readonly aroundMs: number;
};

/** Fewer runs than this say little. */
const LEAST_CHANCE = 0.2;
/** Storms of the tropics begin nearer to the equator than this; winter storms do not. */
const TROPICS_DEG = 28;
/** The model lists some storms twice, once by name and once as one that may form. */
const SAME_STORM_KM = 500;
/** Until then, a forecast is taken to be of the present. */
const NEW_MS = 24 * 3_600_000;

/** Leaves out what is not a storm of the tropics, and what is another one over again. */
export function usefulRuns({ startMs, runCount, groups }: StormRuns): StormRuns {
  const kept = groups.filter(({ isForming }) => !isForming);
  const forming = groups
    .filter(({ isForming }) => isForming)
    .map((group) => ({ group, strong: strongRuns(group.runs, -Infinity, Infinity).length }))
    .filter(
      ({ group, strong }) =>
        strong >= LEAST_CHANCE * runCount &&
        median(group.runs.map(([first]) => Math.abs(first!.latDeg))) <= TROPICS_DEG,
    )
    .sort((a, b) => b.strong - a.strong);
  for (const { group } of forming) {
    if (!kept.some((other) => isSameStorm(group, other))) kept.push(group);
  }
  return { startMs, runCount, groups: kept };
}

/** The runs from one instant to another, and the storms that they form between the two. */
export function runsBetween(
  { startMs, runCount, groups }: StormRuns,
  fromMs: number,
  toMs: number,
  /** The storms there are at the first instant, or null when that is not known. */
  storms: readonly LonLat[] | null,
): { groups: StormRunGroup[]; forming: FormingStorm[] } {
  const kept: StormRunGroup[] = [];
  const forming: FormingStorm[] = [];
  /** The storms that have their runs already. */
  const served = new Set<LonLat>();
  const isNew = fromMs - startMs < NEW_MS;
  for (const group of groups) {
    const runs = (group.isForming ? strongRuns(group.runs, fromMs, toMs) : group.runs)
      .map((run) => cutRun(run, fromMs, toMs))
      .filter((run) => run.length > 1);
    const there = runs.filter(([first]) => first!.timeMs === fromMs);
    const now = there.length > runs.length / 2 ? middlePlace(there.map(([first]) => first!)) : null;
    const storm = now && storms?.find((one) => distanceKm(one, now) < SAME_STORM_KM);
    // Storms that are over go on for a while in the model.
    if (!group.isForming && storms && isNew && !storm) continue;
    if (group.isForming) {
      const chance = runs.length / runCount;
      if (chance < LEAST_CHANCE) continue;
      if (storm) {
        if (!served.has(storm)) kept.push({ ...group, isForming: false, runs });
        served.add(storm);
        continue;
      }
      const born = runs.map((run) => run.find(({ windKt }) => windKt >= GALE_KT) ?? run[0]!);
      const at = middlePlace(born);
      if (Math.abs(at.latDeg) > TROPICS_DEG) continue;
      forming.push({ id: group.id, ...at, chance, aroundMs: median(born.map(({ timeMs }) => timeMs)) });
    }
    if (storm) served.add(storm);
    if (runs.length > 0) kept.push({ ...group, runs });
  }
  return { groups: kept, forming };
}

/** What a click on a storm that may form says. */
export function describeFormingStorm({ chance, aroundMs }: FormingStorm): StormText {
  return {
    name: "May become a tropical storm",
    strength: null,
    details: [
      `In ${Math.round(chance * 100)}% of the forecast's runs`,
      `Around ${utcHour(aroundMs)}`,
      "Not a warning service",
    ],
  };
}

/** Those that are a tropical storm at some time between the two. */
function strongRuns(runs: readonly StormRun[], fromMs: number, toMs: number): StormRun[] {
  return runs.filter((run) =>
    run.some(({ timeMs, windKt }) => windKt >= GALE_KT && timeMs >= fromMs && timeMs <= toMs),
  );
}

/** The part of a run between two instants, its first and last point where the run is then. */
function cutRun(run: StormRun, fromMs: number, toMs: number): StormRun {
  const at = (ms: number): StormRunPoint[] => {
    const next = run.findIndex(({ timeMs }) => timeMs > ms);
    if (next < 1) return [];
    const a = run[next - 1]!;
    const b = run[next]!;
    const t = (ms - a.timeMs) / (b.timeMs - a.timeMs);
    return [
      { ...curvePoint(run, next, t), timeMs: ms, windKt: a.windKt + (b.windKt - a.windKt) * t },
    ];
  };
  return [
    ...at(fromMs),
    ...run.filter(({ timeMs }) => timeMs > fromMs && timeMs <= toMs),
    ...(run.some(({ timeMs }) => timeMs === toMs) ? [] : at(toMs)),
  ];
}

/** A run as longitudes and latitudes in pairs, with points between each two to round it. */
export function runLonLat(run: StormRun): Float32Array {
  const points: number[] = [];
  run.forEach(({ lonDeg, latDeg }, i) => {
    for (let t = 0.25; i > 0 && t < 1; t += 0.25) {
      const between = curvePoint(run, i, t);
      points.push(between.lonDeg, between.latDeg);
    }
    points.push(lonDeg, latDeg);
  });
  return Float32Array.from(points);
}

/** Whether most runs of the one begin where the other is at the time. */
function isSameStorm(group: StormRunGroup, other: StormRunGroup): boolean {
  const near = group.runs.filter(([first]) =>
    other.runs.some((run) =>
      run.some((p) => p.timeMs === first!.timeMs && distanceKm(p, first!) < SAME_STORM_KM),
    ),
  );
  return near.length > group.runs.length / 2;
}

function middlePlace(places: readonly LonLat[]): LonLat {
  const unwrapped = unwrapPath(places);
  return {
    lonDeg: median(unwrapped.map(({ lonDeg }) => lonDeg)),
    latDeg: median(unwrapped.map(({ latDeg }) => latDeg)),
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1] ?? NaN;
}
