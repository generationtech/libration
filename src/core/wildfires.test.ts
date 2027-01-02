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
import { nearestWithin } from "./greatCircle";
import {
  describeFire,
  firesAt,
  shownFires,
  wasFireSeen,
  type FireSightings,
} from "./wildfires";

const NOON = Date.UTC(2024, 8, 10, 12);
const WORLD_PX_PER_DEG = 5.3;

/** Of rows of longitude, latitude, megawatts, and minutes from noon. */
function seen(...rows: (readonly [number, number, number, number])[]): FireSightings {
  const noon = NOON / 60_000;
  const sorted = [...rows].sort((a, b) => a[3] - b[3]);
  return {
    lonDeg: Float32Array.from(sorted, (row) => row[0]),
    latDeg: Float32Array.from(sorted, (row) => row[1]),
    powerMw: Float32Array.from(sorted, (row) => row[2]),
    minute: Int32Array.from(sorted, (row) => noon + row[3]),
  };
}

describe("fires made of what satellites saw", () => {
  it("joins the heat seen close together, and puts the fire where it was strongest", () => {
    const fires = firesAt([seen([10.01, 5.01, 20, -60], [10.05, 5.05, 50, -60])], NOON);
    expect(fires).toHaveLength(1);
    expect(fires[0]!.powerMw).toBe(70);
    expect(fires[0]!.lonDeg).toBeCloseTo(10.05, 4);
  });

  it("does not add up what two passes saw, but takes the stronger", () => {
    const day = seen([10.01, 5.01, 80, -700], [10.02, 5.02, 30, -60], [10.03, 5.03, 30, -59]);
    expect(firesAt([day], NOON)).toMatchObject([{ powerMw: 80, seenMs: NOON - 700 * 60_000 }]);
  });

  it("takes only those of the 24 hours before, from both days", () => {
    const before = seen([10, 5, 40, -24 * 60], [20, 5, 41, -24 * 60 + 1]);
    const today = seen([30, 5, 42, 0], [40, 5, 43, 1]);
    expect(firesAt([before, today], NOON).map(({ powerMw }) => powerMw)).toEqual([42, 41]);
    expect(wasFireSeen([before], NOON)).toBe(true);
    expect(wasFireSeen([before], NOON + 60_000)).toBe(false);
  });
});

describe("thinning", () => {
  const sightings = [
    seen([10.1, 4.1, 500, -60], [10.6, 4.6, 200, -60], [11.4, 5.2, 90, -60], [30.1, 4.1, 3, -60]),
  ];
  const powers = (pxPerDeg: number, strongOnly = false): number[] =>
    shownFires(sightings, NOON, strongOnly, pxPerDeg).map(({ powerMw }) => powerMw);

  it("shows only the strongest of a neighborhood on the whole world, and no weak ones", () => {
    expect(powers(WORLD_PX_PER_DEG)).toEqual([500]);
  });

  it("shows more as the map grows, each as strong as before", () => {
    expect(powers(WORLD_PX_PER_DEG * 4)).toEqual([500, 200, 90]);
    expect(powers(WORLD_PX_PER_DEG * 16)).toEqual([500, 200, 90, 3]);
  });

  it("can leave out all but strong ones", () => {
    expect(powers(WORLD_PX_PER_DEG * 16, true)).toEqual([500, 200]);
  });

  it("gives the same list while nothing changed, so that it can be drawn again", () => {
    const first = shownFires(sightings, NOON, false, WORLD_PX_PER_DEG);
    expect(shownFires(sightings, NOON, false, WORLD_PX_PER_DEG * 1.01)).toBe(first);
    expect(shownFires(sightings, NOON + 24 * 3_600_000, false, WORLD_PX_PER_DEG)).toEqual([]);
  });
});

describe("a clicked fire", () => {
  const fires = firesAt([seen([179.95, 5, 1234, -60], [170, 5, 40, -60])], NOON);

  it("is the nearest within reach, across the date line too", () => {
    expect(nearestWithin(fires, { lonDeg: -179.9, latDeg: 5 }, 1)).toBe(fires[0]);
    expect(nearestWithin(fires, { lonDeg: 175, latDeg: 5 }, 1)).toBeNull();
  });

  it("is described by its strength and when it was seen", () => {
    expect(describeFire(fires[0]!)).toEqual({
      name: "Fire or other heat, 1,200 MW",
      seen: "Seen 10 Sept, 11:00 UTC",
    });
  });
});
