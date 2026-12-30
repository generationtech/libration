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
 * Seasons, supermoons, and planetary conjunctions, worked out a UTC calendar year at a time.
 * The definitions are Libration's own choices, recorded in ADR 0049.
 */

import {
  AngleBetween,
  Body,
  Ecliptic,
  GeoVector,
  Libration,
  NextLunarApsis,
  SearchLunarApsis,
  SearchMoonPhase,
  Seasons,
  type Vector,
} from "astronomy-engine";
import type { PlanetaryBodyId } from "../planetaryBodies";

export const ASTRONOMICAL_EVENT_KINDS = ["season", "supermoon", "conjunction"] as const;
export type AstronomicalEventKind = (typeof ASTRONOMICAL_EVENT_KINDS)[number];

export type AstronomicalEvent = {
  /** Stable across sessions: kind, what it is, and the UTC date. */
  readonly id: string;
  readonly kind: AstronomicalEventKind;
  readonly utcMs: number;
  readonly title: string;
  /** One sentence without a full stop, for the event browser. */
  readonly detail: string;
  /** The planets of a conjunction. */
  readonly planets?: readonly PlanetaryBodyId[];
};

/** The first and last UTC calendar years with events, the same as the eclipse catalog. */
export const ASTRONOMICAL_EVENTS_FIRST_YEAR = 1900;
export const ASTRONOMICAL_EVENTS_LAST_YEAR = 2100;

/** How near a full Moon is to its closest approach: 1 at that orbit's perigee, 0 at its apogee. */
export const SUPERMOON_MIN_RELATIVE_NEARNESS = 0.9;
export const CONJUNCTION_MAX_SEPARATION_DEG = 3;
/** Nearer the Sun than this, a pair sets in twilight and is lost in the glare. */
export const CONJUNCTION_MIN_SUN_DISTANCE_DEG = 12;

const DAY_MS = 86_400_000;
const FULL_MOON_PHASE_DEG = 180;
/** Longer than a lunar month, so a search from any instant finds the next full Moon. */
const FULL_MOON_SEARCH_DAYS = 35;
const APSIS_SEARCH_BACK_DAYS = 29;
const APSIDES_AROUND_FULL_MOON = 5;

const CONJUNCTION_PLANETS = [Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn] as const;
/** Coarse steps to bracket each least separation. Mercury, the fastest, takes weeks between two. */
const CONJUNCTION_STEP_MS = 2 * DAY_MS;
const CONJUNCTION_PRECISION_MS = 30_000;
/** Farther from the Sun than this, a pair is up for most of the night. */
const UP_MOST_OF_NIGHT_SUN_DISTANCE_DEG = 120;

const eventsByYear = new Map<number, readonly AstronomicalEvent[]>();

/** Every event of a UTC calendar year in order, or none outside the supported years. */
export function astronomicalEventsInYear(year: number): readonly AstronomicalEvent[] {
  if (year < ASTRONOMICAL_EVENTS_FIRST_YEAR || year > ASTRONOMICAL_EVENTS_LAST_YEAR) {
    return [];
  }
  const kept = eventsByYear.get(year);
  if (kept) {
    return kept;
  }
  const events = [...seasonsOfYear(year), ...supermoonsOfYear(year), ...conjunctionsOfYear(year)].sort(
    (a, b) => a.utcMs - b.utcMs,
  );
  eventsByYear.set(year, events);
  return events;
}

/** The first event after an instant that is wanted, up to and including `untilUtcMs`. */
export function nextAstronomicalEvent(
  afterUtcMs: number,
  untilUtcMs: number,
  wanted: (event: AstronomicalEvent) => boolean,
): AstronomicalEvent | null {
  const lastYear = Math.min(utcYear(untilUtcMs), ASTRONOMICAL_EVENTS_LAST_YEAR);
  for (let year = Math.max(utcYear(afterUtcMs), ASTRONOMICAL_EVENTS_FIRST_YEAR); year <= lastYear; year++) {
    const found = astronomicalEventsInYear(year).find((e) => e.utcMs > afterUtcMs && wanted(e));
    if (found) {
      return found.utcMs <= untilUtcMs ? found : null;
    }
  }
  return null;
}

/** The last event before an instant that is wanted, back to and including `sinceUtcMs`. */
export function previousAstronomicalEvent(
  beforeUtcMs: number,
  sinceUtcMs: number,
  wanted: (event: AstronomicalEvent) => boolean,
): AstronomicalEvent | null {
  const firstYear = Math.max(utcYear(sinceUtcMs), ASTRONOMICAL_EVENTS_FIRST_YEAR);
  for (let year = Math.min(utcYear(beforeUtcMs), ASTRONOMICAL_EVENTS_LAST_YEAR); year >= firstYear; year--) {
    const found = [...astronomicalEventsInYear(year)]
      .reverse()
      .find((e) => e.utcMs < beforeUtcMs && wanted(e));
    if (found) {
      return found.utcMs >= sinceUtcMs ? found : null;
    }
  }
  return null;
}

function utcYear(utcMs: number): number {
  return new Date(utcMs).getUTCFullYear();
}

function utcYmd(utcMs: number): string {
  return new Date(utcMs).toISOString().slice(0, 10);
}

function seasonsOfYear(year: number): AstronomicalEvent[] {
  const seasons = Seasons(year);
  const season = (slug: string, utcMs: number, title: string, detail: string): AstronomicalEvent => ({
    id: `season:${slug}:${utcYmd(utcMs)}`,
    kind: "season",
    utcMs,
    title,
    detail,
  });
  const equinox = "The Sun is over the equator, and day and night are nearly equal everywhere";
  return [
    season("march-equinox", seasons.mar_equinox.date.getTime(), "March equinox", equinox),
    season(
      "june-solstice",
      seasons.jun_solstice.date.getTime(),
      "June solstice",
      "The Sun is as far north as it goes: the longest day in the north, the shortest in the south",
    ),
    season("september-equinox", seasons.sep_equinox.date.getTime(), "September equinox", equinox),
    season(
      "december-solstice",
      seasons.dec_solstice.date.getTime(),
      "December solstice",
      "The Sun is as far south as it goes: the longest day in the south, the shortest in the north",
    ),
  ];
}

function supermoonsOfYear(year: number): AstronomicalEvent[] {
  const endMs = Date.UTC(year + 1, 0, 1);
  const fullMoons: { utcMs: number; km: number }[] = [];
  let from = Date.UTC(year, 0, 1);
  for (;;) {
    const full = SearchMoonPhase(FULL_MOON_PHASE_DEG, new Date(from), FULL_MOON_SEARCH_DAYS);
    if (!full || full.date.getTime() >= endMs) {
      break;
    }
    const utcMs = full.date.getTime();
    fullMoons.push({ utcMs, km: Libration(full).dist_km });
    from = utcMs + DAY_MS;
  }
  const closestKm = Math.min(...fullMoons.map((m) => m.km));
  return fullMoons
    .filter((m) => relativeNearness(m.utcMs, m.km) >= SUPERMOON_MIN_RELATIVE_NEARNESS)
    .map(({ utcMs, km }) => ({
      id: `supermoon:${utcYmd(utcMs)}`,
      kind: "supermoon",
      utcMs,
      title: "Supermoon",
      detail: `Full Moon ${Math.round(km).toLocaleString("en-US")} km away${
        km === closestKm ? ", the closest of the year" : ""
      }`,
    }));
}

function relativeNearness(fullMoonUtcMs: number, km: number): number {
  let apsis = SearchLunarApsis(new Date(fullMoonUtcMs - APSIS_SEARCH_BACK_DAYS * DAY_MS));
  const nearest = { perigee: apsis, apogee: apsis };
  const gap = { perigee: Infinity, apogee: Infinity };
  for (let i = 0; i < APSIDES_AROUND_FULL_MOON; i++) {
    const kind = apsis.kind === 0 ? "perigee" : "apogee";
    const away = Math.abs(apsis.time.date.getTime() - fullMoonUtcMs);
    if (away < gap[kind]) {
      gap[kind] = away;
      nearest[kind] = apsis;
    }
    apsis = NextLunarApsis(apsis);
  }
  const { perigee, apogee } = nearest;
  return (apogee.dist_km - km) / (apogee.dist_km - perigee.dist_km);
}

function apparentVector(body: Body, utcMs: number): Vector {
  return GeoVector(body, new Date(utcMs), true);
}

function conjunctionsOfYear(year: number): AstronomicalEvent[] {
  const startMs = Date.UTC(year, 0, 1);
  const endMs = Date.UTC(year + 1, 0, 1);
  const times: number[] = [];
  for (let t = startMs - CONJUNCTION_STEP_MS; t <= endMs + CONJUNCTION_STEP_MS; t += CONJUNCTION_STEP_MS) {
    times.push(t);
  }
  const tracks = CONJUNCTION_PLANETS.map((planet) => times.map((t) => apparentVector(planet, t)));
  const events: AstronomicalEvent[] = [];
  for (let a = 0; a < CONJUNCTION_PLANETS.length; a++) {
    for (let b = a + 1; b < CONJUNCTION_PLANETS.length; b++) {
      const coarse = times.map((_, i) => AngleBetween(tracks[a]![i]!, tracks[b]![i]!));
      for (let i = 1; i < times.length - 1; i++) {
        if (coarse[i]! > coarse[i - 1]! || coarse[i]! >= coarse[i + 1]!) {
          continue;
        }
        const pair = [CONJUNCTION_PLANETS[a]!, CONJUNCTION_PLANETS[b]!] as const;
        const utcMs = leastSeparationAt(pair, times[i - 1]!, times[i + 1]!);
        const event = utcMs >= startMs && utcMs < endMs ? conjunctionAt(pair, utcMs) : null;
        if (event) {
          events.push(event);
        }
      }
    }
  }
  return events;
}

type PlanetPair = readonly [Body, Body];

function separationDeg([a, b]: PlanetPair, utcMs: number): number {
  return AngleBetween(apparentVector(a, utcMs), apparentVector(b, utcMs));
}

/** Golden-section search between two instants with a single least separation between them. */
function leastSeparationAt(pair: PlanetPair, fromMs: number, toMs: number): number {
  const ratio = (Math.sqrt(5) - 1) / 2;
  let low = fromMs;
  let high = toMs;
  let left = high - ratio * (high - low);
  let right = low + ratio * (high - low);
  let atLeft = separationDeg(pair, left);
  let atRight = separationDeg(pair, right);
  while (high - low > CONJUNCTION_PRECISION_MS) {
    if (atLeft < atRight) {
      high = right;
      right = left;
      atRight = atLeft;
      left = high - ratio * (high - low);
      atLeft = separationDeg(pair, left);
    } else {
      low = left;
      left = right;
      atLeft = atRight;
      right = low + ratio * (high - low);
      atRight = separationDeg(pair, right);
    }
  }
  return Math.round((low + high) / 2);
}

function conjunctionAt(pair: PlanetPair, utcMs: number): AstronomicalEvent | null {
  const separation = separationDeg(pair, utcMs);
  if (separation > CONJUNCTION_MAX_SEPARATION_DEG) {
    return null;
  }
  const sun = apparentVector(Body.Sun, utcMs);
  const planets = pair.map((planet) => apparentVector(planet, utcMs));
  const sunDistance = Math.min(...planets.map((v) => AngleBetween(v, sun)));
  if (sunDistance < CONJUNCTION_MIN_SUN_DISTANCE_DEG) {
    return null;
  }
  const eastOfSunDeg = (((Ecliptic(planets[0]!).elon - Ecliptic(sun).elon) % 360) + 360) % 360;
  return {
    id: `conjunction:${pair[0]}-${pair[1]}:${utcYmd(utcMs)}`.toLowerCase(),
    kind: "conjunction",
    utcMs,
    title: `${pair[0]} and ${pair[1]} close together`,
    detail: `${separationLabel(separation)} apart, ${skyLabel(sunDistance, eastOfSunDeg)}`,
    planets: pair.map((planet) => planet.toLowerCase() as PlanetaryBodyId),
  };
}

function separationLabel(deg: number): string {
  return `${deg.toFixed(deg < 0.95 ? 2 : 1)}°`;
}

function skyLabel(sunDistanceDeg: number, eastOfSunDeg: number): string {
  if (sunDistanceDeg > UP_MOST_OF_NIGHT_SUN_DISTANCE_DEG) {
    return "up for most of the night";
  }
  const sky = eastOfSunDeg < 180 ? "in the evening sky" : "in the morning sky";
  return `${sky}, ${Math.round(sunDistanceDeg)}° from the Sun`;
}
