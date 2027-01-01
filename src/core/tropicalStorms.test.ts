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
  describeStorm,
  fixAt,
  pathBetween,
  STORM_STRENGTHS,
  stormAt,
  stormCategory,
  stormKind,
  stormNear,
  stormStrength,
  UNNAMED_STORM,
  type Storm,
  type StormFix,
} from "./tropicalStorms";

const HOUR = 3_600_000;
const fix = (hours: number, lonDeg: number, latDeg: number, windKt = 100): StormFix => ({
  timeMs: hours * HOUR,
  lonDeg,
  latDeg,
  windKt,
  pressureHpa: null,
  reach: null,
});
const storm = (patch: Partial<Storm> = {}): Storm => ({
  id: "a",
  name: "Milton",
  track: [fix(0, -90, 20, 30), fix(6, -89, 20, 50), fix(12, -88, 21, 70)],
  forecast: [fix(24, -86, 23, 100), fix(48, -82, 27, 90)],
  issuedMs: 12 * HOUR,
  isOver: false,
  ...patch,
});

describe("how strong a storm is", () => {
  it("follows the Saffir–Simpson scale", () => {
    const names = [30, 35, 65, 85, 100, 115, 140].map(stormStrength);
    expect(names).toEqual(STORM_STRENGTHS);
    expect(names.map(stormCategory)).toEqual([0, 0, 1, 2, 3, 4, 5]);
  });

  it("is not thrown off by a wind that was converted to other units and back", () => {
    // 65 knots as 33 m/s.
    expect(stormStrength(33 / 0.514444)).toBe("category1");
  });
});

describe("what a storm is called", () => {
  it("depends on the part of the world", () => {
    expect(stormKind(fix(0, -80, 25))).toBe("Hurricane");
    expect(stormKind(fix(0, 130, 25))).toBe("Typhoon");
    expect(stormKind(fix(0, 190, 25))).toBe("Hurricane");
    expect(stormKind(fix(0, 88, 18))).toBe("Cyclone");
    expect(stormKind(fix(0, 150, -18))).toBe("Cyclone");
    expect(stormKind(fix(0, 130, 25, 40))).toBe("Tropical storm");
  });
});

describe("where a storm is", () => {
  it("is on its track, and then on its forecast", () => {
    expect(stormAt(storm(), 6 * HOUR)).toMatchObject({ lonDeg: -89, latDeg: 20, windKt: 50 });
    expect(stormAt(storm(), 24 * HOUR)).toMatchObject({ lonDeg: -86, latDeg: 23 });
    expect(stormAt(storm(), 9 * HOUR)?.windKt).toBe(60);
  });

  it("is nowhere before it began, after its forecast, or once it is over", () => {
    expect(stormAt(storm(), -HOUR)).toBeNull();
    expect(stormAt(storm(), 49 * HOUR)).toBeNull();
    expect(stormAt(storm({ isOver: true }), 13 * HOUR)).toBeNull();
  });

  it("holds its last place until the next bulletin, without a forecast", () => {
    const silent = storm({ forecast: [] });
    expect(stormAt(silent, 20 * HOUR)).toMatchObject({ lonDeg: -88, latDeg: 21 });
    expect(stormAt(silent, 25 * HOUR)).toBeNull();
  });

  it("goes on over 180°", () => {
    const over = storm({ track: [fix(0, 178, 10)], forecast: [fix(12, -178, 10)] });
    expect(stormAt(over, 6 * HOUR)?.lonDeg).toBeCloseTo(180);
  });
});

describe("the path of a storm", () => {
  it("is a curve through every known place", () => {
    const { track } = storm();
    for (const place of track) {
      const at = fixAt(track, place.timeMs)!;
      expect(at.lonDeg).toBeCloseTo(place.lonDeg);
      expect(at.latDeg).toBeCloseTo(place.latDeg);
    }
  });

  it("is cut to the time wanted", () => {
    const path = pathBetween(storm().track, 3 * HOUR, 100 * HOUR);
    expect(path[0]!.timeMs).toBe(3 * HOUR);
    expect(path[path.length - 1]!.timeMs).toBe(12 * HOUR);
    expect(pathBetween(storm().track, 12 * HOUR, 20 * HOUR)).toEqual([]);
    expect(pathBetween([], 0, HOUR)).toEqual([]);
  });
});

describe("a click on a storm", () => {
  it("says what it is, and when that is from", () => {
    const text = describeStorm(storm(), stormAt(storm(), 12 * HOUR)!);
    expect(text.name).toBe("Hurricane Milton");
    expect(text.strength).toBe("Category 1");
    expect(text.details).toEqual([
      "Winds of 70 knots, 130 km/h",
      "Bulletin of 1 Jan, 12:00 UTC",
      "Not a warning service",
    ]);
  });

  it("reads well without a name", () => {
    const unnamed = { ...storm(), name: UNNAMED_STORM };
    expect(describeStorm(unnamed, stormAt(unnamed, 12 * HOUR)!).name).toBe("Unnamed hurricane");
  });

  it("has no warning to refer to once the storm is over", () => {
    const past = { ...storm(), isOver: true };
    expect(describeStorm(past, stormAt(past, 0)!).details).not.toContain("Not a warning service");
  });

  it("says so when the place is a forecast", () => {
    const text = describeStorm(storm(), stormAt(storm(), 24 * HOUR)!);
    expect(text.details).toContain("Where its forecast has it at this time");
  });

  it("finds the nearest one in reach, over 180° too", () => {
    const storms = [{ at: fix(0, 179, 10) }, { at: fix(0, 170, 10) }];
    expect(stormNear(storms, { lonDeg: -179, latDeg: 10 }, 5)).toBe(storms[0]);
    expect(stormNear(storms, { lonDeg: 0, latDeg: 10 }, 5)).toBeNull();
  });
});
