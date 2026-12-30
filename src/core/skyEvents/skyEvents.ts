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

/** Eclipses and worked-out astronomical events in one list, for the event browser. */

import {
  ASTRONOMICAL_EVENTS_FIRST_YEAR,
  ASTRONOMICAL_EVENTS_LAST_YEAR,
  astronomicalEventsInYear,
  type AstronomicalEvent,
} from "../astronomicalEvents/astronomicalEvents";
import { LUNAR_ECLIPSE_EVENTS, SOLAR_ECLIPSE_EVENTS } from "../eclipse/eclipseAuthority";
import { lunarEclipseTypeTitle, solarEclipseTypeTitle } from "../eclipse/eclipseEventCopy";
import { getCalendarYmdInZone } from "../wallTimeInZone";

export const SKY_EVENTS_FIRST_YEAR = ASTRONOMICAL_EVENTS_FIRST_YEAR;
export const SKY_EVENTS_LAST_YEAR = ASTRONOMICAL_EVENTS_LAST_YEAR;

export type SkyEventKind = AstronomicalEvent["kind"] | "solarEclipse" | "lunarEclipse";

export type SkyEvent = Omit<AstronomicalEvent, "kind"> & {
  readonly kind: SkyEventKind;
  /** The same as `utcMs`, the moment that matters most, for an event that is only a moment. */
  readonly startMs: number;
  readonly endMs: number;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const YEARS_KEPT = 8;

const ECLIPSES: readonly SkyEvent[] = [
  ...SOLAR_ECLIPSE_EVENTS.map((e): SkyEvent => {
    return {
      id: e.id,
      kind: "solarEclipse",
      utcMs: e.greatestEclipseUtcMs,
      startMs: e.globalStartMs,
      endMs: e.globalEndMs,
      title: solarEclipseTypeTitle(e.subtype),
      detail: `Somewhere on Earth sees it for ${duration(e.globalEndMs - e.globalStartMs)}`,
    };
  }),
  ...LUNAR_ECLIPSE_EVENTS.map((e): SkyEvent => {
    return {
      id: e.id,
      kind: "lunarEclipse",
      utcMs: e.greatestEclipseUtcMs,
      startMs: e.globalStartMs,
      endMs: e.globalEndMs,
      title: lunarEclipseTypeTitle(e.subtype),
      detail: `The Moon takes ${duration(e.globalEndMs - e.globalStartMs)} to cross Earth\u2019s shadow`,
    };
  }),
];

const keptYears = new Map<string, readonly SkyEvent[]>();

/** Every event of a calendar year of the zone, in order. */
export function skyEventsOfYear(year: number, timeZone: string): readonly SkyEvent[] {
  const key = `${year}|${timeZone}`;
  const kept = keptYears.get(key);
  if (kept) {
    return kept;
  }
  // The zone's year starts and ends up to 14 hours away from the UTC one.
  const nearby = [year - 1, year, year + 1].flatMap(astronomicalEventsInYear).map(asMoment);
  const events = [...nearby, ...ECLIPSES]
    .filter(({ utcMs }) => Math.abs(new Date(utcMs).getUTCFullYear() - year) <= 1)
    .filter(({ utcMs }) => getCalendarYmdInZone(utcMs, timeZone).y === year)
    .sort((a, b) => a.utcMs - b.utcMs);
  if (keptYears.size >= YEARS_KEPT) {
    keptYears.clear();
  }
  keptYears.set(key, events);
  return events;
}

/** The first wanted event after an instant, in that calendar year or the one after it. */
export function nextSkyEvent(
  afterUtcMs: number,
  timeZone: string,
  wanted: (event: SkyEvent) => boolean,
): SkyEvent | null {
  const { y } = getCalendarYmdInZone(afterUtcMs, timeZone);
  for (const year of [y, y + 1]) {
    const found = skyEventsOfYear(year, timeZone).find((e) => e.utcMs > afterUtcMs && wanted(e));
    if (found) {
      return found;
    }
  }
  return null;
}

export type SkyEventPlayback = {
  readonly fromMs: number;
  readonly untilMs: number;
  readonly speedMultiplier: number;
};

/** How to play an event through: an eclipse from end to end, a moment with half a day either side. */
export function skyEventPlayback(event: SkyEvent): SkyEventPlayback {
  return event.startMs === event.endMs
    ? {
        fromMs: event.utcMs - 12 * HOUR_MS,
        untilMs: event.utcMs + 12 * HOUR_MS,
        speedMultiplier: 3600,
      }
    : {
        fromMs: event.startMs - 10 * MINUTE_MS,
        untilMs: event.endMs + 10 * MINUTE_MS,
        speedMultiplier: 600,
      };
}

function asMoment(event: AstronomicalEvent): SkyEvent {
  return { ...event, startMs: event.utcMs, endMs: event.utcMs };
}

function duration(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
