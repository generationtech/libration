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

import { formatEclipseRelativeTime } from "../eclipse/eclipseEventCopy";
import type { EventNotice } from "../eventNotices";
import { astronomicalEventsInYear } from "./astronomicalEvents";

const HOUR_MS = 3_600_000;
const ANNOUNCED_BEFORE_MS = 24 * HOUR_MS;
/** A moment has no length, but the evening of a supermoon is still worth a line. */
const ANNOUNCED_AFTER_MS = 6 * HOUR_MS;

/** Lines for the seasons, supermoons, and conjunctions around an instant, such as "June solstice · in 3h 12m". */
export function astronomicalEventNotices(nowMs: number, timeZone: string): EventNotice[] {
  const fromMs = nowMs - ANNOUNCED_AFTER_MS;
  const untilMs = nowMs + ANNOUNCED_BEFORE_MS;
  const firstYear = new Date(fromMs).getUTCFullYear();
  const lastYear = new Date(untilMs).getUTCFullYear();
  const events = [
    ...astronomicalEventsInYear(firstYear),
    ...(lastYear > firstYear ? astronomicalEventsInYear(lastYear) : []),
  ];
  return events
    .filter((event) => event.utcMs > fromMs && event.utcMs <= untilMs)
    .map((event) => {
      const when =
        event.utcMs > nowMs
          ? formatEclipseRelativeTime(nowMs, event.utcMs, timeZone)
          : timeSince(nowMs - event.utcMs);
      return {
        id: event.id,
        family: event.kind,
        lifecycle: event.utcMs > nowMs ? "upcoming" : "past",
        startUtcMs: event.utcMs,
        endUtcMs: null,
        text: `${event.title} · ${when}`,
        sortTimeUtcMs: event.utcMs,
      };
    });
}

function timeSince(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) {
    return "now";
  }
  return minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}
