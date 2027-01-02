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

/** Floods, which of them go on at a time, and what the card of a clicked one says. */

import type { CardText } from "./cardText";
import type { LonLat } from "./greatCircle";

/** How badly people are hit, by the alerts of GDACS. */
export const FLOOD_ALERTS = ["green", "orange", "red"] as const;
export type FloodAlert = (typeof FLOOD_ALERTS)[number];

/** A flood at the middle of the area that it covers. */
export type Flood = LonLat & {
  readonly id: string;
  /** Of the country, or of several. */
  readonly countries: readonly string[];
  readonly alert: FloodAlert;
  readonly startMs: number;
  /** When it is over; null while it goes on. */
  readonly endMs: number | null;
  /** Its page at GDACS. */
  readonly page: string | null;
};

const DAY_MS = 86_400_000;

const EFFECT: Readonly<Record<FloodAlert, string>> = {
  green: "Fewer than 100 dead and 80,000 driven from home, as far as is known",
  orange: "More than 100 dead, or 80,000 driven from home",
  red: "More than 1,000 dead, or 800,000 driven from home",
};

/** The floods that go on at the instant, those that hit the most people first. */
export function floodsAt(floods: readonly Flood[], utcMs: number): Flood[] {
  return floods
    .filter(({ startMs, endMs }) => startMs <= utcMs && (endMs === null || utcMs < endMs))
    .sort(
      (a, b) =>
        FLOOD_ALERTS.indexOf(b.alert) - FLOOD_ALERTS.indexOf(a.alert) ||
        b.startMs - a.startMs ||
        (a.id < b.id ? -1 : 1),
    );
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function describeFlood(flood: Flood, utcMs: number): CardText {
  const { countries, alert, startMs, endMs, page } = flood;
  const days = Math.floor((utcMs - startMs) / DAY_MS) + 1;
  const since = `Since ${DATE.format(startMs)}, day ${days}`;
  return {
    name: countries.length === 0 ? "Flood" : `Flood in ${listed(countries)}`,
    details: [
      endMs === null ? since : `${since} of ${Math.round((endMs - startMs) / DAY_MS)}`,
      EFFECT[alert],
      "The mark is in the middle of the area",
    ],
    links: page === null ? [] : [{ label: "More from GDACS", href: page }],
  };
}

/** "Laos", "Laos and Thailand", or "Cambodia, Laos, and Thailand". */
function listed(names: readonly string[]): string {
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/** The country, short enough for the map: "Cambodia and 3 more". */
export function floodLabel({ countries }: Flood): string {
  const [first = "", ...more] = countries;
  return more.length === 0 ? first : `${first} and ${more.length} more`;
}
