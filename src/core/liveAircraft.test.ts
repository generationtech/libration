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
import { aircraftNear, aircraftPlaceAt, describeAircraft, isAircraftTime } from "./liveAircraft";
import { aircraftRow, HEARD_AT_MS, snapshotOf } from "./liveAircraft.testSupport";

const MINUTE = 60_000;
const one = (over: Parameters<typeof aircraftRow>[0] = {}) => snapshotOf(aircraftRow(over)).aircraft[0]!;

describe("aircraftPlaceAt", () => {
  it("goes on from where and when it was heard, at its speed and heading", () => {
    const place = aircraftPlaceAt(one({ ageSeconds: 300 }), HEARD_AT_MS + 5 * MINUTE);
    expect(place.lonDeg).toBeCloseTo(1, 6);
    expect(place.latDeg).toBeCloseTo(0, 6);
  });

  it("crosses more degrees of longitude far north, and the date line", () => {
    const { lonDeg } = aircraftPlaceAt(one({ lonDeg: 179, latDeg: 60 }), HEARD_AT_MS + 10 * MINUTE);
    expect(lonDeg).toBeCloseTo(-179, 6);
  });

  it("stays where its heading or speed is not known", () => {
    for (const over of [{ headingDeg: null }, { speedKt: null }]) {
      expect(aircraftPlaceAt(one({ lonDeg: 5, ...over }), HEARD_AT_MS + 9 * MINUTE)).toMatchObject({
        lonDeg: 5,
        latDeg: 0,
      });
    }
  });
});

describe("isAircraftTime", () => {
  it("is from when they were heard until too many have turned", () => {
    const heard = snapshotOf();
    const at = (minutes: number): boolean => isAircraftTime(heard, HEARD_AT_MS + minutes * MINUTE);
    expect([-2, -0.5, 0, 12, 13].map(at)).toEqual([false, true, true, true, false]);
  });
});

describe("aircraftNear", () => {
  const { aircraft } = snapshotOf(
    aircraftRow({ aircraft: "a", lonDeg: 179.5 }),
    aircraftRow({ aircraft: "b", lonDeg: -178 }),
  );
  const near = (lonDeg: number, withinDeg: number) =>
    aircraftNear(aircraft, { lonDeg, latDeg: 0 }, HEARD_AT_MS, withinDeg)?.aircraft;

  it("is the nearest within reach, also over the date line", () => {
    expect(near(-179.8, 1)).toBe("a");
    expect(near(-179.8, 0.5)).toBeUndefined();
    expect(near(-178.5, 5)).toBe("b");
  });
});

describe("describeAircraft", () => {
  it("names an airline flight, and how to look it up", () => {
    const { name, movement, query } = describeAircraft(one());
    expect(name).toBe("LH 401, Lufthansa");
    expect(movement).toContain("36,000 ft");
    expect(movement).toContain("360 kt");
    expect(query?.callSigns).toContain("DLH401");
  });

  it("says when nothing is known", () => {
    const silent = one({ callSign: null, altitudeFt: null, speedKt: null });
    expect(describeAircraft(silent)).toEqual({
      name: "Aircraft without a call sign",
      movement: null,
      query: null,
    });
  });
});
