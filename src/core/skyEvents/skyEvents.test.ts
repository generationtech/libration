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
import { nextSkyEvent, skyEventPlayback, skyEventsOfYear, type SkyEvent } from "./skyEvents";

const HOUR_MS = 3_600_000;
const all = (): boolean => true;
const titles = (events: readonly SkyEvent[]): string[] =>
  events.map((e) => `${new Date(e.utcMs).toISOString().slice(5, 10)} ${e.title}`);

describe("skyEventsOfYear", () => {
  it("puts eclipses and worked-out events of a year in one order", () => {
    const events = skyEventsOfYear(2026, "UTC");
    expect(titles(events)).toEqual(
      expect.arrayContaining([
        "02-17 Annular solar eclipse",
        "03-03 Total lunar eclipse",
        "06-21 June solstice",
        "08-12 Total solar eclipse",
        "11-24 Supermoon",
        "12-24 Supermoon",
      ]),
    );
    const times = events.map((e) => e.utcMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
  });

  it("follows the calendar of the zone at the ends of a year", () => {
    // Every event is in one year only, whatever the zone.
    const zones = ["UTC", "Pacific/Kiritimati", "Pacific/Pago_Pago"];
    const inYears = zones.map((zone) =>
      [1999, 2000, 2001, 2002, 2003].flatMap((year) => skyEventsOfYear(year, zone).map((e) => e.id)),
    );
    for (const ids of inYears) {
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toEqual(inYears[0]);
    }
  });

  it("has nothing outside the supported years", () => {
    expect(skyEventsOfYear(1899, "UTC")).toEqual([]);
    expect(skyEventsOfYear(2101, "UTC")).toEqual([]);
  });
});

describe("nextSkyEvent", () => {
  it("looks into the next year when this one has no more", () => {
    const next = nextSkyEvent(Date.UTC(2026, 11, 30), "UTC", (e) => e.kind === "season");
    expect(next?.title).toBe("March equinox");
    expect(new Date(next!.utcMs).getUTCFullYear()).toBe(2027);
  });

  it("finds none after the last supported year", () => {
    expect(nextSkyEvent(Date.UTC(2100, 11, 31), "UTC", all)).toBeNull();
  });
});

describe("skyEventPlayback", () => {
  it("plays an eclipse from end to end, and a moment with half a day either side", () => {
    const events = skyEventsOfYear(2026, "UTC");
    const eclipse = events.find((e) => e.kind === "solarEclipse")!;
    const plan = skyEventPlayback(eclipse);
    expect(plan.fromMs).toBeLessThan(eclipse.startMs);
    expect(plan.untilMs).toBeGreaterThan(eclipse.endMs);
    const season = events.find((e) => e.kind === "season")!;
    expect(skyEventPlayback(season)).toEqual({
      fromMs: season.utcMs - 12 * HOUR_MS,
      untilMs: season.utcMs + 12 * HOUR_MS,
      speedMultiplier: 3600,
    });
  });
});
