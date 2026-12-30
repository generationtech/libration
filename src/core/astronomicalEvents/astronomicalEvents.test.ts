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
import {
  astronomicalEventsInYear,
  nextAstronomicalEvent,
  previousAstronomicalEvent,
  type AstronomicalEventKind,
} from "./astronomicalEvents";

const MINUTE_MS = 60_000;

function ofKind(kind: AstronomicalEventKind, year: number) {
  return astronomicalEventsInYear(year).filter((e) => e.kind === kind);
}

function minute(utcMs: number): string {
  return new Date(utcMs).toISOString().slice(0, 16);
}

describe("seasons", () => {
  // US Naval Observatory, Earth's Seasons, as published by the US National Weather Service.
  it.each([
    [2025, ["2025-03-20T09:01", "2025-06-21T02:42", "2025-09-22T18:19", "2025-12-21T15:03"]],
    [2026, ["2026-03-20T14:46", "2026-06-21T08:24", "2026-09-23T00:05", "2026-12-21T20:50"]],
    [2027, ["2027-03-20T20:25", "2027-06-21T14:11", "2027-09-23T06:02", "2027-12-22T02:42"]],
  ])("match the published times of %i within two minutes", (year, published) => {
    const seasons = ofKind("season", year);
    expect(seasons.map((e) => e.title)).toEqual([
      "March equinox",
      "June solstice",
      "September equinox",
      "December solstice",
    ]);
    seasons.forEach((e, i) => {
      expect(Math.abs(e.utcMs - Date.parse(`${published[i]}Z`))).toBeLessThanOrEqual(2 * MINUTE_MS);
    });
  });
});

describe("supermoons", () => {
  // Fred Espenak, Full Moon at Perigee, 2001 to 2100 (astropixels.com).
  it.each([
    [2023, ["2023-07-03", "2023-08-01", "2023-08-31", "2023-09-29"]],
    [2024, ["2024-08-19", "2024-09-18", "2024-10-17", "2024-11-15"]],
    [2025, ["2025-10-07", "2025-11-05", "2025-12-04"]],
    [2026, ["2026-01-03", "2026-11-24", "2026-12-24"]],
    [2027, ["2027-01-22", "2027-02-20"]],
    [2028, ["2028-01-12", "2028-02-10", "2028-03-11", "2028-04-09"]],
    [2029, ["2029-01-30", "2029-02-28", "2029-03-30", "2029-04-28", "2029-05-27"]],
    [2030, ["2030-03-19", "2030-04-18", "2030-05-17", "2030-06-15", "2030-07-15"]],
    [2031, ["2031-05-07", "2031-06-05", "2031-07-04", "2031-08-03", "2031-09-01"]],
    [2032, ["2032-06-23", "2032-07-22", "2032-08-21", "2032-09-19", "2032-10-18"]],
  ])("are those published for %i", (year, published) => {
    expect(ofKind("supermoon", year).map((e) => minute(e.utcMs).slice(0, 10))).toEqual(published);
  });

  it("names the closest full Moon of the year", () => {
    expect(ofKind("supermoon", 2026).map((e) => e.detail.includes("closest"))).toEqual([
      false,
      false,
      true,
    ]);
  });
});

describe("conjunctions", () => {
  it.each([
    [2020, "conjunction:jupiter-saturn:2020-12-21", "0.10° apart, in the evening sky, 30° from the Sun"],
    [2022, "conjunction:venus-jupiter:2022-04-30", "0.23° apart, in the morning sky, 43° from the Sun"],
    [2023, "conjunction:venus-jupiter:2023-03-02", "0.49° apart, in the evening sky, 31° from the Sun"],
    [2026, "conjunction:venus-jupiter:2026-06-09", "1.6° apart, in the evening sky, 37° from the Sun"],
    [2026, "conjunction:mars-jupiter:2026-11-16", "1.2° apart, in the morning sky, 88° from the Sun"],
  ])("in %i include %s", (year, id, detail) => {
    expect(ofKind("conjunction", year).find((e) => e.id === id)?.detail).toBe(detail);
  });

  it("leaves out pairs lost in the Sun's glare", () => {
    // Venus and Mars met 0.2° apart on 8 January 2026, less than 1° from the Sun.
    expect(ofKind("conjunction", 2026).some((e) => e.id.includes("venus-mars"))).toBe(false);
  });

  it("finds all three meetings when the planets loop back past each other", () => {
    const saturnJupiter = [1940, 1941].flatMap((year) =>
      ofKind("conjunction", year).filter((e) => e.id.includes("jupiter-saturn")),
    );
    expect(saturnJupiter).toHaveLength(3);
  });
});

describe("the year's list", () => {
  it("is in order, unique, and inside its year at both ends of the range", () => {
    for (const year of [1900, 2026, 2100]) {
      const events = astronomicalEventsInYear(year);
      expect(events.length).toBeGreaterThan(4);
      expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
      expect(events.map((e) => e.utcMs)).toEqual(events.map((e) => e.utcMs).sort((a, b) => a - b));
      expect(events.every((e) => new Date(e.utcMs).getUTCFullYear() === year)).toBe(true);
    }
  });

  it("is empty outside the range", () => {
    expect(astronomicalEventsInYear(1899)).toEqual([]);
    expect(astronomicalEventsInYear(2101)).toEqual([]);
  });
});

describe("next and previous", () => {
  const season = (e: { kind: string }) => e.kind === "season";
  const marchEquinox = ofKind("season", 2027)[0]!;
  const decemberSolstice = ofKind("season", 2026)[3]!;

  it("cross from one year into another", () => {
    expect(nextAstronomicalEvent(decemberSolstice.utcMs, Date.UTC(2100, 0, 1), season)).toBe(marchEquinox);
    expect(previousAstronomicalEvent(marchEquinox.utcMs, Date.UTC(1900, 0, 1), season)).toBe(decemberSolstice);
  });

  it("stop at the end of the range asked for", () => {
    expect(nextAstronomicalEvent(decemberSolstice.utcMs, marchEquinox.utcMs - 1, season)).toBeNull();
    expect(previousAstronomicalEvent(marchEquinox.utcMs, decemberSolstice.utcMs + 1, season)).toBeNull();
  });
});
