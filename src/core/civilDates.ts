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

/** Which date it is in each area of a time zone map, and where it changes. */

import type { TimeZoneMap, TimeZoneMapLine } from "./timeZoneMap";
import { linesBetweenDifferent, type AreaOffsets } from "./timeZoneClocks";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Clocks on either side of the date line are about a day apart; no others differ by half as much. */
const DATE_LINE_MIN_HOURS = 12;

/** For every area its dates, as days since 1 January 1970: two where clocks are disputed around midnight. */
export type AreaDates = readonly (readonly number[])[];

export function areaDates(offsets: AreaOffsets, utcMs: number): AreaDates {
  return offsets.map((hours) => [
    ...new Set(hours.map((offset) => Math.floor((utcMs + offset * HOUR_MS) / DAY_MS))),
  ]);
}

/**
 * Where the date changes. The date line stays where it is; the other line is midnight by the clock, which
 * goes around the Earth once a day.
 */
export function dateBoundaries(
  map: TimeZoneMap,
  offsets: AreaOffsets,
  dates: AreaDates,
): { dateLine: TimeZoneMapLine[]; midnight: TimeZoneMapLine[] } {
  // For an hour a day some of its neighbours share a date, but the line is there all the same.
  const isDateLine = ({ left, right }: TimeZoneMapLine) =>
    Math.abs(offsets[left]![0]! - offsets[right]![0]!) > DATE_LINE_MIN_HOURS;
  return {
    dateLine: linesBetweenDifferent(map, offsets).filter(isDateLine),
    midnight: linesBetweenDifferent(map, dates).filter((line) => !isDateLine(line)),
  };
}

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" });

/** "Wed 15". */
export function shortDateName(day: number): string {
  const date = new Date(day * DAY_MS);
  return `${weekday.format(date)} ${date.getUTCDate()}`;
}
