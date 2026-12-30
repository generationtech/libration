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

/** Where the Sun and Moon stand in one place's sky, and when they rise and set there. */

import { Body, Equator, Horizon, Observer, SearchRiseSet } from "astronomy-engine";

export type SkyBody = "sun" | "moon";

export type SkyObserver = { readonly latitudeDeg: number; readonly longitudeDeg: number };

export type SkyPosition = {
  /** Of the centre, above the horizon, as refraction makes it look. */
  readonly altitudeDeg: number;
  /** Clockwise from north. */
  readonly azimuthDeg: number;
};

export type SkyDayOfBody = {
  /** Evenly spaced from the start of the day to its end, both included. */
  readonly altitudesDeg: readonly number[];
  readonly risesMs: readonly number[];
  readonly setsMs: readonly number[];
};

export type SkyDay = Readonly<Record<SkyBody, SkyDayOfBody>> & {
  readonly startMs: number;
  readonly endMs: number;
};

const ENGINE_BODY: Record<SkyBody, Body> = { sun: Body.Sun, moon: Body.Moon };

const DAY_MS = 86_400_000;
const ALTITUDES_PER_DAY = 96;
/** Past an event by enough that a search from here finds the one after it. */
const AFTER_EVENT_MS = 60_000;

const COMPASS_POINTS = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
] as const;

function engineObserver({ latitudeDeg, longitudeDeg }: SkyObserver): Observer {
  return new Observer(latitudeDeg, longitudeDeg, 0);
}

/**
 * Seen from the surface rather than the Earth's centre, which lowers the Moon by up to a degree.
 */
export function skyPosition(body: SkyBody, observer: SkyObserver, utcMs: number): SkyPosition {
  const date = new Date(utcMs);
  const from = engineObserver(observer);
  const { ra, dec } = Equator(ENGINE_BODY[body], date, from, true, true);
  const { altitude, azimuth } = Horizon(date, from, ra, dec, "normal");
  return { altitudeDeg: altitude, azimuthDeg: azimuth };
}

/** Rises are of the upper edge, with refraction, as almanacs give them. */
function crossings(
  body: SkyBody,
  observer: SkyObserver,
  direction: 1 | -1,
  startMs: number,
  endMs: number,
): number[] {
  const found: number[] = [];
  let fromMs = startMs;
  while (fromMs < endMs) {
    const next = SearchRiseSet(
      ENGINE_BODY[body],
      engineObserver(observer),
      direction,
      new Date(fromMs),
      (endMs - fromMs) / DAY_MS,
    );
    if (next === null || next.date.getTime() >= endMs) {
      break;
    }
    found.push(next.date.getTime());
    fromMs = next.date.getTime() + AFTER_EVENT_MS;
  }
  return found;
}

export function skyDay(observer: SkyObserver, startMs: number, endMs: number): SkyDay {
  const ofBody = (body: SkyBody): SkyDayOfBody => ({
    altitudesDeg: Array.from(
      { length: ALTITUDES_PER_DAY + 1 },
      (_, i) =>
        skyPosition(body, observer, startMs + ((endMs - startMs) * i) / ALTITUDES_PER_DAY)
          .altitudeDeg,
    ),
    risesMs: crossings(body, observer, 1, startMs, endMs),
    setsMs: crossings(body, observer, -1, startMs, endMs),
  });
  return { startMs, endMs, sun: ofBody("sun"), moon: ofBody("moon") };
}

export function compassPoint(azimuthDeg: number): string {
  return COMPASS_POINTS[((Math.round(azimuthDeg / 22.5) % 16) + 16) % 16]!;
}
