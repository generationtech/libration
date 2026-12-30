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
import { compassPoint, skyDay, skyPosition, type SkyObserver } from "./observerSky";

const NEW_YORK = { latitudeDeg: 40.7128, longitudeDeg: -74.006 };
const LONDON = { latitudeDeg: 51.5074, longitudeDeg: -0.1278 };
const SYDNEY = { latitudeDeg: -33.8688, longitudeDeg: 151.2093 };
const TROMSO = { latitudeDeg: 69.6492, longitudeDeg: 18.9553 };

const HOUR = 3_600_000;

/** Rises and sets to the nearest minute, on the local clock. */
function almanac(observer: SkyObserver, date: string, offsetHours: number) {
  const startMs = Date.parse(`${date}T00:00:00Z`) - offsetHours * HOUR;
  const day = skyDay(observer, startMs, startMs + 24 * HOUR);
  const clock = (utcMs: number) =>
    new Date(Math.round((utcMs + offsetHours * HOUR) / 60_000) * 60_000).toISOString().slice(11, 16);
  return {
    sun: [day.sun.risesMs.map(clock), day.sun.setsMs.map(clock)],
    moon: [day.moon.risesMs.map(clock), day.moon.setsMs.map(clock)],
  };
}

/** Expected values from the US Naval Observatory's "one day" and "celestial navigation" services. */
describe("observer sky", () => {
  it("gives rises and sets to the almanac's minute", () => {
    expect(almanac(NEW_YORK, "2026-06-21", -4)).toEqual({
      sun: [["05:25"], ["20:31"]],
      moon: [["12:50"], ["00:29"]],
    });
    expect(almanac(LONDON, "2026-12-24", 0)).toEqual({
      sun: [["08:05"], ["15:55"]],
      moon: [["16:08"], ["08:57"]],
    });
    expect(almanac(SYDNEY, "2027-03-10", 11)).toEqual({
      sun: [["06:50"], ["19:21"]],
      moon: [["08:21"], ["20:00"]],
    });
  });

  it("finds no moonrise on a day that has none", () => {
    expect(almanac(NEW_YORK, "2026-06-05", -4).moon).toEqual([[], ["09:51"]]);
  });

  it("finds no sunrise or sunset under the midnight sun", () => {
    expect(almanac(TROMSO, "2026-06-21", 2)).toEqual({
      sun: [[], []],
      moon: [["12:18"], ["00:37"]],
    });
  });

  it("places both bodies as the observer sees them, with parallax and refraction", () => {
    const newYork = Date.parse("2026-06-21T20:00:00Z");
    const sun = skyPosition("sun", NEW_YORK, newYork);
    expect(sun.altitudeDeg).toBeCloseTo(48.305184 - 0.001596 + 0.014894, 1);
    expect(sun.azimuthDeg).toBeCloseTo(259.797531, 1);
    const moon = skyPosition("moon", NEW_YORK, newYork);
    expect(moon.altitudeDeg).toBeCloseTo(32.361955 - 0.800504 + 0.027142, 1);
    expect(moon.azimuthDeg).toBeCloseTo(126.803247, 0);

    const sydney = skyPosition("moon", SYDNEY, Date.parse("2027-03-10T03:00:00Z"));
    expect(sydney.altitudeDeg).toBeCloseTo(48.550083 - 0.627542 + 0.015092, 1);
    expect(sydney.azimuthDeg).toBeCloseTo(5.236758, 0);
  });

  it("samples the altitude from the start of the day to its end", () => {
    const startMs = Date.parse("2026-06-21T04:00:00Z");
    const { sun } = skyDay(NEW_YORK, startMs, startMs + 24 * HOUR);
    expect(sun.altitudesDeg[0]).toBe(skyPosition("sun", NEW_YORK, startMs).altitudeDeg);
    expect(sun.altitudesDeg[sun.altitudesDeg.length - 1]).toBe(
      skyPosition("sun", NEW_YORK, startMs + 24 * HOUR).altitudeDeg,
    );
  });

  it("names the nearest of sixteen compass points", () => {
    expect([0, 11, 12, 134, 270, 349, 360].map(compassPoint)).toEqual([
      "N", "N", "NNE", "SE", "W", "N", "N",
    ]);
  });
});
