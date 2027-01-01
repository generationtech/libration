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
import { plumeCell, stormPlume, strikeChances } from "./stormPlume";
import type { StormRun, StormRunGroup } from "./stormRuns";

const run = (fromLon: number, toLon: number, latDeg: number): StormRun => [
  { timeMs: 0, lonDeg: fromLon, latDeg, windKt: 60 },
  { timeMs: 1, lonDeg: toLon, latDeg, windKt: 60 },
];
const group = (...runs: StormRun[]): StormRunGroup => ({ id: "a", isForming: false, runs });
const chanceAt = (groups: StormRunGroup[], count: number, lonDeg: number, latDeg: number) =>
  strikeChances(groups, count)[plumeCell(lonDeg, latDeg)]!;

describe("how likely a storm passes near a place", () => {
  it("is the share of the runs that do", () => {
    const groups = [group(run(0, 10, 20), run(0, 10, 20), run(0, 10, -20))];
    expect(chanceAt(groups, 4, 5, 20)).toBeCloseTo(0.5);
    expect(chanceAt(groups, 4, 5, -20)).toBeCloseTo(0.25);
    expect(chanceAt(groups, 4, 5, 0)).toBe(0);
  });

  it("counts a run once, even when it comes back", () => {
    const back: StormRun = [...run(0, 10, 20), { timeMs: 2, lonDeg: 0, latDeg: 20, windKt: 60 }];
    expect(chanceAt([group(back)], 2, 5, 20)).toBeCloseTo(0.5);
  });

  it("reaches 120 km to either side, far north too", () => {
    for (const latDeg of [0.1, 50]) {
      const groups = [group(run(0, 0.4, latDeg))];
      const degrees = (km: number) => km / (111.2 * Math.cos((latDeg * Math.PI) / 180));
      expect(chanceAt(groups, 1, -degrees(90), latDeg)).toBe(1);
      expect(chanceAt(groups, 1, -degrees(160), latDeg)).toBe(0);
    }
  });

  it("goes on over 180°", () => {
    const groups = [group(run(175, 185, 10))];
    expect(chanceAt(groups, 1, 177, 10)).toBe(1);
    expect(chanceAt(groups, 1, -177, 10)).toBe(1);
  });

  it("is that of any storm where two may come", () => {
    const groups = [group(run(0, 10, 20)), group(run(0, 10, 20))];
    expect(chanceAt(groups, 2, 5, 20)).toBeCloseTo(0.75);
  });
});

describe("the picture of it", () => {
  const alphaAt = (groups: StormRunGroup[], lonDeg: number, latDeg: number) =>
    stormPlume(groups, 2)!.rgba[plumeCell(lonDeg, latDeg) * 4 + 3]!;

  it("is stronger where more runs agree, and empty elsewhere", () => {
    const groups = [group(run(0, 20, 20), run(10, 20, 20))];
    expect(alphaAt(groups, 16, 20)).toBeGreaterThan(alphaAt(groups, 4, 20));
    expect(alphaAt(groups, 4, 20)).toBeGreaterThan(0);
    expect(alphaAt(groups, 4, -20)).toBe(0);
  });

  it("is none without runs", () => {
    expect(stormPlume([], 51)).toBeNull();
  });
});
