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
 * Fires seen by satellite, thinned to what a map can show. A day has up to 110,000 places where a satellite
 * saw heat. Those close together become one fire, as strong as all the heat seen in it at one pass. Of the
 * fires, a map shows the strongest in each cell of a grid, which gets finer as the map grows. Both grids are
 * fixed to the Earth, so that nothing jumps while the map moves, and a fire is as strong at any scale.
 */

import { distanceKm, type LonLat } from "./greatCircle";

const MINUTE_MS = 60_000;
/** Fires are shown for a day after they were seen: a satellite sees a place about twice in that time. */
export const FIRE_SHOWN_MINUTES = 24 * 60;
/** What is seen this much later was seen at another pass. An orbit takes about 100 minutes. */
const SAME_PASS_MINUTES = 20;

/** What a satellite saw, one entry in each list for every place, the earliest first. */
export type FireSightings = Readonly<{
  lonDeg: Float32Array;
  latDeg: Float32Array;
  /** Megawatts given off as heat. */
  powerMw: Float32Array;
  /** Minutes since 1970. */
  minute: Int32Array;
}>;

export type Fire = LonLat & {
  /** All the heat seen in it at its strongest pass. */
  readonly powerMw: number;
  /** When that was. */
  readonly seenMs: number;
};

/** Heat seen within a cell of this size, up to 14 km wide, counts as one fire. */
const ONE_FIRE_DEG = 1 / 8;
const LARGEST_CELL_DEG = 2;
const CELL_PX = 8;

/** How far apart fires are shown on a map of this scale, about. */
function fireCellDeg(pxPerDeg: number): number {
  let cellDeg = LARGEST_CELL_DEG;
  while (cellDeg > ONE_FIRE_DEG && (cellDeg / 2) * pxPerDeg >= CELL_PX) cellDeg /= 2;
  return cellDeg;
}

const cellOf = ({ lonDeg, latDeg }: LonLat, cellDeg: number): number =>
  Math.floor((latDeg + 90) / cellDeg) * Math.ceil(360 / cellDeg) +
  Math.floor((lonDeg + 180) / cellDeg);

type GrowingFire = {
  powerMw: number;
  minute: number;
  /** The strongest sighting of any pass: where the fire is drawn. */
  lonDeg: number;
  latDeg: number;
  strongestMw: number;
  passMw: number;
  passMinute: number;
};

/** The fires seen in the day before the instant, the strongest first. */
export function firesAt(sightings: readonly FireSightings[], utcMs: number): readonly Fire[] {
  const untilMinute = Math.floor(utcMs / MINUTE_MS);
  const fires = new Map<number, GrowingFire>();
  for (const { lonDeg, latDeg, powerMw, minute } of sightings) {
    const end = firstAfter(minute, untilMinute);
    for (let i = firstAfter(minute, untilMinute - FIRE_SHOWN_MINUTES); i < end; i++) {
      const lon = lonDeg[i]!;
      const lat = latDeg[i]!;
      const power = powerMw[i]!;
      const at = minute[i]!;
      const key = cellOf({ lonDeg: lon, latDeg: lat }, ONE_FIRE_DEG);
      const fire = fires.get(key);
      if (fire === undefined) {
        fires.set(key, {
          powerMw: power,
          minute: at,
          lonDeg: lon,
          latDeg: lat,
          strongestMw: power,
          passMw: power,
          passMinute: at,
        });
        continue;
      }
      fire.passMw = at - fire.passMinute <= SAME_PASS_MINUTES ? fire.passMw + power : power;
      fire.passMinute = at;
      if (fire.passMw > fire.powerMw) {
        fire.powerMw = fire.passMw;
        fire.minute = at;
      }
      if (power > fire.strongestMw) {
        fire.strongestMw = power;
        fire.lonDeg = lon;
        fire.latDeg = lat;
      }
    }
  }
  return [...fires.values()]
    .map(({ lonDeg, latDeg, powerMw, minute }) => ({
      lonDeg,
      latDeg,
      powerMw,
      seenMs: minute * MINUTE_MS,
    }))
    .sort((a, b) => b.powerMw - a.powerMw);
}

/** Weaker ones are left out of a map whose cells are this large: there are thousands, and each says little. */
const LEAST_MW_PER_CELL_DEG = 10;
const STRONG_MW = 100;

/** The last answers for each set of sightings, which many frames and clicks ask for again. */
type LastAnswers = {
  untilMs: number;
  fires: readonly Fire[];
  asked: string;
  shown: readonly Fire[];
};
const lastAnswers = new WeakMap<readonly FireSightings[], LastAnswers>();

/** The fires seen in the day before `untilMs` to draw on a map of this scale, the strongest first. */
export function shownFires(
  sightings: readonly FireSightings[],
  untilMs: number,
  strongOnly: boolean,
  pxPerDeg: number,
): readonly Fire[] {
  const cellDeg = fireCellDeg(pxPerDeg);
  const asked = [untilMs, strongOnly, cellDeg].join();
  const last = lastAnswers.get(sightings);
  if (last?.asked === asked) return last.shown;
  const fires = last?.untilMs === untilMs ? last.fires : firesAt(sightings, untilMs);
  const leastMw = Math.max(cellDeg * LEAST_MW_PER_CELL_DEG, strongOnly ? STRONG_MW : 0);
  const taken = new Set<number>();
  const shown = fires.filter((fire) => {
    const cell = cellOf(fire, cellDeg);
    if (fire.powerMw < leastMw || taken.has(cell)) return false;
    taken.add(cell);
    return true;
  });
  lastAnswers.set(sightings, { untilMs, fires, asked, shown });
  return shown;
}

/** Whether any was seen in the day before the instant. */
export function wasFireSeen(sightings: readonly FireSightings[], utcMs: number): boolean {
  const untilMinute = Math.floor(utcMs / MINUTE_MS);
  return sightings.some(
    ({ minute }) =>
      firstAfter(minute, untilMinute) > firstAfter(minute, untilMinute - FIRE_SHOWN_MINUTES),
  );
}

/** Where the first entry later than `after` is, in a list that only rises. */
function firstAfter(minutes: Int32Array, after: number): number {
  let low = 0;
  let high = minutes.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (minutes[middle]! <= after) low = middle + 1;
    else high = middle;
  }
  return low;
}

const KM_PER_LATITUDE_DEG = 111;

/** The nearest of the fires within so many degrees of latitude, or null. */
export function fireNear(fires: readonly Fire[], at: LonLat, withinDeg: number): Fire | null {
  let nearest: Fire | null = null;
  let nearestKm = withinDeg * KM_PER_LATITUDE_DEG;
  for (const fire of fires) {
    // Most are on another continent, and need no more than this.
    if (Math.abs(fire.latDeg - at.latDeg) > withinDeg) continue;
    const km = distanceKm(at, fire);
    if (km <= nearestKm) {
      nearest = fire;
      nearestKm = km;
    }
  }
  return nearest;
}

const SEEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
const POWER = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });

export type FireText = {
  /** "Fire or other heat, 1,200 MW". */
  readonly name: string;
  /** "Seen 10 Sept, 17:24 UTC". */
  readonly seen: string;
};

export function describeFire({ powerMw, seenMs }: Fire): FireText {
  return {
    name: `Fire or other heat, ${POWER.format(Math.max(1, powerMw))} MW`,
    seen: `Seen ${SEEN.format(seenMs)} UTC`,
  };
}
