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

import { Body, Observer, SearchRiseSet } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { dayLengthHours, dayLengths, dayLengthText } from "./dayLength";
import { subsolarPoint } from "./subsolarPoint";

describe("day length", () => {
  it.each([
    [52.5, "2026-06-21"],
    [52.5, "2026-12-21"],
    [-33.9, "2026-10-10"],
    [0, "2026-03-20"],
    [64.1, "2026-02-01"],
  ])("agrees with computed sunrise and sunset at %s° on %s", (latDeg, day) => {
    const observer = new Observer(latDeg, 0, 0);
    const from = new Date(`${day}T00:00:00Z`);
    const rise = SearchRiseSet(Body.Sun, observer, +1, from, 1)!;
    const set = SearchRiseSet(Body.Sun, observer, -1, rise, 1)!;
    const sun = subsolarPoint(Date.parse(`${day}T12:00:00Z`));
    const offMinutes = (dayLengthHours(latDeg, sun.latDeg) - (set.ut - rise.ut) * 24) * 60;
    expect(Math.abs(offMinutes)).toBeLessThan(1.5);
  });

  it("finds each hour once at a solstice, and the ends of day and night", () => {
    const { lines, bands } = dayLengths(23.44);
    expect(lines.map(({ hours }) => hours)).toEqual(Array.from({ length: 23 }, (_, i) => 23 - i));
    for (const { latDeg, hours } of lines) expect(dayLengthHours(latDeg, 23.44)).toBeCloseTo(hours, 5);
    expect(bands[0]).toMatchObject({ northDeg: 90, kind: "allDay" });
    expect(bands[0]!.southDeg).toBeCloseTo(90 - 23.44 - 0.833, 4);
    expect(bands[bands.length - 1]).toMatchObject({ southDeg: -90, kind: "allNight" });
    expect(bands[bands.length - 1]!.northDeg).toBeCloseTo(-(90 - 23.44 + 0.833), 4);
  });

  it("has the Sun up all day at both poles at an equinox", () => {
    const { lines, bands } = dayLengths(0);
    expect([bands[0]!.kind, bands[bands.length - 1]!.kind]).toEqual(["allDay", "allDay"]);
    expect(lines.length).toBeGreaterThan(0);
    bands.slice(1).forEach((band, i) => expect(band.northDeg).toBe(bands[i]!.southDeg));
    for (const { hours } of lines) expect(hours).toBeGreaterThan(12);
  });

  it("says it in words", () => {
    expect(dayLengthText(0, 0)).toBe("Daylight: 12 h 7 min");
    expect(dayLengthText(80, 23)).toBe("The Sun does not set");
    expect(dayLengthText(-80, 23)).toBe("The Sun does not rise");
  });
});
