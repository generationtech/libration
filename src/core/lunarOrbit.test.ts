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

import {
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  SearchGlobalSolarEclipse,
  SearchLunarEclipse,
} from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { lunarDistance, nextLunarApsides, nextLunarNodes, type LunarNode } from "./lunarOrbit";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const at = (iso: string): number => Date.parse(`${iso}Z`);

/** Every passage of a node from one instant to another. */
function passages(fromMs: number, toMs: number): (LunarNode & { direction: string })[] {
  const out: (LunarNode & { direction: string })[] = [];
  let t = fromMs;
  while (out.length < 1000) {
    const { ascending, descending } = nextLunarNodes(t);
    const next =
      ascending.utcMs < descending.utcMs
        ? { ...ascending, direction: "ascending" }
        : { ...descending, direction: "descending" };
    if (next.utcMs >= toMs) {
      break;
    }
    out.push(next);
    t = next.utcMs;
  }
  return out;
}

describe("nextLunarApsides", () => {
  /** Fred Espenak, astropixels.com, Moon at perigee and apogee: 2001 to 2100. */
  it.each([
    ["2026-01-01T00:00", "perigee", "2026-01-01T21:43", 360348],
    ["2026-01-01T00:00", "apogee", "2026-01-13T20:48", 405437],
    ["2026-01-02T00:00", "perigee", "2026-01-29T21:53", 365878],
    ["2026-02-11T00:00", "perigee", "2026-02-24T23:18", 370132],
    ["2026-04-01T00:00", "apogee", "2026-04-07T08:32", 404974],
  ] as const)("after %s, finds the %s of %s", (from, kind, when, km) => {
    const found = nextLunarApsides(at(from))[kind];
    expect(Math.abs(found.utcMs - at(when))).toBeLessThan(10 * MINUTE_MS);
    expect(Math.abs(found.km - km)).toBeLessThan(20);
  });

  it("says which way the Moon is going, and agrees with the distance", () => {
    for (let t = at("2026-01-01T00:00"); t < at("2026-03-01T00:00"); t += 1.7 * DAY_MS) {
      const isGrowing = lunarDistance(t + 10 * MINUTE_MS).km > lunarDistance(t).km;
      expect(nextLunarApsides(t).receding).toBe(isGrowing);
    }
  });

  it("moves on from an event at the moment it happens, forward and back in time", () => {
    const { perigee } = nextLunarApsides(at("2026-01-01T00:00"));
    const after = nextLunarApsides(perigee.utcMs);
    expect(after.perigee.utcMs - perigee.utcMs).toBeGreaterThan(20 * DAY_MS);
    expect(nextLunarApsides(perigee.utcMs + 1)).toBe(after);
    expect(nextLunarApsides(at("2026-01-01T00:00")).perigee.utcMs).toBe(perigee.utcMs);
  });
});

describe("nextLunarNodes", () => {
  /** Fred Espenak, astropixels.com, Moon nodes: 2001 to 2100, with the eclipses it marks. */
  it("finds the published passages of early 2026 and their eclipses", () => {
    const published = [
      ["2026-01-07T11:22", "descending", null],
      ["2026-01-22T00:03", "ascending", null],
      ["2026-02-03T19:18", "descending", null],
      ["2026-02-18T06:19", "ascending", "solar"],
      ["2026-03-03T04:35", "descending", "lunar"],
      ["2026-03-17T15:22", "ascending", null],
      ["2026-03-30T11:34", "descending", null],
    ] as const;
    const found = passages(at("2026-01-01T00:00"), at("2026-04-01T00:00"));
    expect(found.map((n) => [n.direction, n.eclipse])).toEqual(published.map((p) => [p[1], p[2]]));
    found.forEach((n, i) => {
      expect(Math.abs(n.utcMs - at(published[i]![0]))).toBeLessThan(3 * MINUTE_MS);
    });
  });

  it("meets every eclipse of twenty years once, as astronomy-engine finds them", () => {
    const from = at("2026-01-10T00:00");
    const to = at("2046-01-01T00:00");
    let solar = 0;
    for (let e = SearchGlobalSolarEclipse(new Date(from)); e.peak.date.getTime() < to; solar += 1) {
      e = NextGlobalSolarEclipse(e.peak);
    }
    let lunar = 0;
    for (let e = SearchLunarEclipse(new Date(from)); e.peak.date.getTime() < to; lunar += 1) {
      e = NextLunarEclipse(e.peak);
    }
    const found = passages(from, to);
    expect(found.filter((n) => n.eclipse === "solar")).toHaveLength(solar);
    expect(found.filter((n) => n.eclipse === "lunar")).toHaveLength(lunar);
  });
});
