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

/** Ticks, labels, and steps for the timeline, in the zone the clock is read in. */

import { utcOffsetHoursForTimeZone } from "../../core/timeZoneOffset";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** 1970-01-01 was a Thursday, so weeks from the epoch are moved on to start on Monday. */
const MONDAY = 4 * DAY;

export const TIMELINE_SPAN_MIN_MS = HOUR;
export const TIMELINE_SPAN_MAX_MS = 80 * 365.25 * DAY;
export const TIMELINE_SPAN_DEFAULT_MS = DAY;

const MIN_LABEL_SPACING_PX = 72;

type Step = { name: string } & ({ ms: number } | { months: number });

const FIVE_MINUTES: Step = { name: "5 minutes", ms: 5 * MINUTE };
const HOUR_STEP: Step = { name: "1 hour", ms: HOUR };
const SIX_HOURS: Step = { name: "6 hours", ms: 6 * HOUR };
const DAY_STEP: Step = { name: "1 day", ms: DAY };
const MONTH_STEP: Step = { name: "1 month", months: 1 };
const QUARTER: Step = { name: "3 months", months: 3 };
const YEAR: Step = { name: "1 year", months: 12 };

export type TimelineGrid = { label: Step; tick: Step };

const GRIDS: readonly TimelineGrid[] = [
  { label: FIVE_MINUTES, tick: { name: "1 minute", ms: MINUTE } },
  { label: { name: "15 minutes", ms: 15 * MINUTE }, tick: FIVE_MINUTES },
  { label: HOUR_STEP, tick: { name: "15 minutes", ms: 15 * MINUTE } },
  { label: { name: "3 hours", ms: 3 * HOUR }, tick: HOUR_STEP },
  { label: SIX_HOURS, tick: HOUR_STEP },
  { label: { name: "12 hours", ms: 12 * HOUR }, tick: { name: "3 hours", ms: 3 * HOUR } },
  { label: DAY_STEP, tick: SIX_HOURS },
  { label: { name: "1 week", ms: 7 * DAY }, tick: DAY_STEP },
  { label: MONTH_STEP, tick: MONTH_STEP },
  { label: QUARTER, tick: MONTH_STEP },
  { label: YEAR, tick: QUARTER },
  { label: { name: "5 years", months: 60 }, tick: YEAR },
  { label: { name: "10 years", months: 120 }, tick: YEAR },
];

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function stepLengthMs(step: Step): number {
  return "ms" in step ? step.ms : step.months * 30.4 * DAY;
}

/** The densest grid whose labels do not crowd each other. */
export function timelineGrid(msPerPx: number): TimelineGrid {
  return (
    GRIDS.find(({ label }) => stepLengthMs(label) / msPerPx >= MIN_LABEL_SPACING_PX) ??
    GRIDS[GRIDS.length - 1]!
  );
}

function offsetMs(utcMs: number, timeZone: string): number {
  return Math.round(utcOffsetHoursForTimeZone(utcMs, timeZone) * HOUR);
}

function utcFromWallMs(wallMs: number, timeZone: string): number {
  const guess = wallMs - offsetMs(wallMs, timeZone);
  return wallMs - offsetMs(guess, timeZone);
}

function wallTimesOnStep(step: Step, fromWallMs: number, toWallMs: number): number[] {
  const times: number[] = [];
  if ("ms" in step) {
    const origin = step.ms === 7 * DAY ? MONDAY : 0;
    const first = Math.ceil((fromWallMs - origin) / step.ms) * step.ms + origin;
    for (let t = first; t <= toWallMs; t += step.ms) {
      times.push(t);
    }
    return times;
  }
  const from = new Date(fromWallMs);
  const months = from.getUTCFullYear() * 12 + from.getUTCMonth();
  for (let m = Math.ceil(months / step.months) * step.months; ; m += step.months) {
    const t = Date.UTC(Math.floor(m / 12), m % 12, 1);
    if (t > toWallMs) {
      return times;
    }
    if (t >= fromWallMs) {
      times.push(t);
    }
  }
}

function tickLabel(wallMs: number, step: Step, hour12: boolean): { text: string; strong: boolean } {
  const d = new Date(wallMs);
  const month = MONTH_NAMES[d.getUTCMonth()]!;
  if (!("ms" in step)) {
    const isYear = d.getUTCMonth() === 0;
    return { text: isYear ? String(d.getUTCFullYear()) : month, strong: isYear && step.months < 12 };
  }
  if (step.ms >= DAY || wallMs % DAY === 0) {
    return { text: `${month} ${d.getUTCDate()}`, strong: step.ms < DAY };
  }
  const h = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, "0");
  if (!hour12) {
    return { text: `${String(h).padStart(2, "0")}:${minutes}`, strong: false };
  }
  const clock = minutes === "00" ? String(h % 12 || 12) : `${h % 12 || 12}:${minutes}`;
  return { text: `${clock} ${h < 12 ? "AM" : "PM"}`, strong: false };
}

export type TimelineTick = {
  utcMs: number;
  label: string | null;
  /** A date among times, or a year among months. */
  strong: boolean;
};

export function timelineTicks(options: {
  fromMs: number;
  toMs: number;
  grid: TimelineGrid;
  timeZone: string;
  hour12: boolean;
}): TimelineTick[] {
  const { fromMs, toMs, grid, timeZone, hour12 } = options;
  const fromOffset = offsetMs(fromMs, timeZone);
  const toOffset = offsetMs(toMs, timeZone);
  // An hour of daylight saving is less than a pixel once ticks are days apart.
  const steady = fromOffset === toOffset || stepLengthMs(grid.tick) >= DAY;
  const toUtc = (wallMs: number): number =>
    steady ? wallMs - fromOffset : utcFromWallMs(wallMs, timeZone);
  const fromWall = fromMs + fromOffset;
  const toWall = toMs + toOffset;
  const labelled = new Set(wallTimesOnStep(grid.label, fromWall, toWall));
  return wallTimesOnStep(grid.tick, fromWall, toWall).map((wallMs) => {
    const label = labelled.has(wallMs) ? tickLabel(wallMs, grid.label, hour12) : null;
    return { utcMs: toUtc(wallMs), label: label?.text ?? null, strong: label?.strong ?? false };
  });
}

/** `utcMs` moved by one step; months and years keep the wall-clock time and the day where it exists. */
export function stepInstant(utcMs: number, step: Step, direction: 1 | -1, timeZone: string): number {
  if ("ms" in step) {
    return utcMs + direction * step.ms;
  }
  const wallMs = utcMs + offsetMs(utcMs, timeZone);
  const d = new Date(wallMs);
  const month = d.getUTCFullYear() * 12 + d.getUTCMonth() + direction * step.months;
  const daysInMonth = new Date(Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0)).getUTCDate();
  const day = Math.min(d.getUTCDate(), daysInMonth);
  const timeOfDay = ((wallMs % DAY) + DAY) % DAY;
  return utcFromWallMs(Date.UTC(Math.floor(month / 12), month % 12, day) + timeOfDay, timeZone);
}

export function clampSpanMs(spanMs: number): number {
  return Math.min(TIMELINE_SPAN_MAX_MS, Math.max(TIMELINE_SPAN_MIN_MS, spanMs));
}
