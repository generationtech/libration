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

import { describe, expect, it } from "vitest";
import { stepInstant, timelineGrid, timelineTicks } from "./timelineScale";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const utc = (iso: string): number => Date.parse(iso);

function labels(fromIso: string, spanMs: number, widthPx: number, timeZone: string, hour12 = true) {
  const fromMs = utc(fromIso);
  return timelineTicks({
    fromMs,
    toMs: fromMs + spanMs,
    grid: timelineGrid(spanMs / widthPx),
    timeZone,
    hour12,
  }).filter((tick) => tick.label !== null);
}

describe("timelineTicks", () => {
  it("labels hours in the display zone and names the date at midnight", () => {
    const ticks = labels("2026-07-01T12:00:00Z", DAY, 640, "America/New_York");
    expect(ticks.map((t) => t.label)).toEqual([
      "9 AM", "12 PM", "3 PM", "6 PM", "9 PM", "Jul 2", "3 AM", "6 AM",
    ]);
    expect(ticks[0]!.utcMs).toBe(utc("2026-07-01T13:00:00Z"));
    expect(ticks.filter((t) => t.strong).map((t) => t.label)).toEqual(["Jul 2"]);
    expect(labels("2026-07-01T12:00:00Z", DAY, 640, "UTC", false)[0]!.label).toBe("12:00");
  });

  it("puts each tick at its own wall time across a daylight saving change", () => {
    const ticks = labels("2026-03-08T05:00:00Z", 12 * HOUR, 320, "America/New_York");
    const byLabel = new Map(ticks.map((t) => [t.label, t.utcMs]));
    expect(byLabel.get("Mar 8")).toBe(utc("2026-03-08T05:00:00Z"));
    expect(byLabel.get("6 AM")).toBe(utc("2026-03-08T10:00:00Z"));
  });

  it("moves to weeks, months, and years as the span grows", () => {
    const week = labels("2026-07-01T00:00:00Z", 30 * DAY, 640, "UTC");
    expect(week.map((t) => t.label)).toEqual(["Jul 6", "Jul 13", "Jul 20", "Jul 27"]);
    const year = labels("2025-10-15T00:00:00Z", 200 * DAY, 640, "UTC");
    expect(year.map((t) => t.label)).toEqual(["Nov", "Dec", "2026", "Feb", "Mar", "Apr", "May"]);
    const decades = labels("1960-06-01T00:00:00Z", 70 * 365 * DAY, 640, "UTC");
    expect(decades.map((t) => t.label)).toEqual([
      "1970", "1980", "1990", "2000", "2010", "2020", "2030",
    ]);
  });
});

describe("stepInstant", () => {
  const month = timelineGrid((200 * DAY) / 640).tick;

  it("keeps the wall-clock time over a daylight saving change", () => {
    expect(stepInstant(utc("2026-02-20T17:00:00Z"), month, 1, "America/New_York")).toBe(
      utc("2026-03-20T16:00:00Z"),
    );
  });

  it("stops at the end of a shorter month", () => {
    expect(stepInstant(utc("2026-03-31T12:00:00Z"), month, -1, "UTC")).toBe(
      utc("2026-02-28T12:00:00Z"),
    );
  });
});
