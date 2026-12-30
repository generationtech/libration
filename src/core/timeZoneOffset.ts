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

const MS_PER_HOUR = 3_600_000;

/** Making one is much slower than using it, and some callers ask every frame. */
const offsetFormats = new Map<string, Intl.DateTimeFormat>();

function parseGmtLongOffsetToHours(s: string | undefined): number | undefined {
  if (!s) {
    return undefined;
  }
  if (s === "GMT") {
    return 0;
  }
  const m = s.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) {
    return undefined;
  }
  const sign = m[1] === "+" ? 1 : -1;
  const h = Number.parseInt(m[2]!, 10);
  const min = m[3] !== undefined ? Number.parseInt(m[3], 10) : 0;
  return sign * (h + min / 60);
}

/**
 * Current UTC offset in hours for {@code timeZone} at {@code nowMs} (DST-aware). Parsed from `longOffset` when available;
 * otherwise derived from `toLocaleString` comparison (same engine behavior as tests).
 */
export function utcOffsetHoursForTimeZone(nowMs: number, timeZone: string): number {
  const d = new Date(nowMs);
  let format = offsetFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" });
    offsetFormats.set(timeZone, format);
  }
  const parts = format.formatToParts(d);
  const tzName = parts.find((p) => p.type === "timeZoneName")?.value;
  const parsed = parseGmtLongOffsetToHours(tzName);
  if (parsed !== undefined) {
    return parsed;
  }
  const utc = new Date(d.toLocaleString("en-US", { timeZone: "UTC" }));
  const inTz = new Date(d.toLocaleString("en-US", { timeZone }));
  return (inTz.getTime() - utc.getTime()) / MS_PER_HOUR;
}

/** Null when this browser's time zone data is older than the zone. */
export function knownUtcOffsetHours(nowMs: number, timeZone: string): number | null {
  try {
    return utcOffsetHoursForTimeZone(nowMs, timeZone);
  } catch {
    return null;
  }
}

/** "UTC+5:30", or "UTC" for no offset. */
export function formatUtcOffset(offsetHours: number): string {
  const minutes = Math.round(Math.abs(offsetHours) * 60);
  if (minutes === 0) {
    return "UTC";
  }
  const rest = minutes % 60 === 0 ? "" : `:${String(minutes % 60).padStart(2, "0")}`;
  return `UTC${offsetHours < 0 ? "−" : "+"}${Math.floor(minutes / 60)}${rest}`;
}
