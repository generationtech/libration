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
import { createTimeContext } from "../core/time";
import { aircraftRow, HEARD_AT_MS, snapshotOf } from "../core/liveAircraft.testSupport";
import { flightPoint, watchedFlight } from "../core/watchedFlight.testSupport";
import { createLiveAircraftLayer } from "./liveAircraftLayer";
import { isLiveAircraftPayload } from "./liveAircraftPayload";

const FLIGHT = watchedFlight([flightPoint(0, 0, 0)]);
const SNAPSHOT = snapshotOf(aircraftRow({ aircraft: "abc123" }), aircraftRow({ aircraft: FLIGHT.aircraft }));

const layer = createLiveAircraftLayer();
const payloadAt = (seconds: number, isWatching = false) => {
  const { data } = layer.getState({
    ...createTimeContext(HEARD_AT_MS + seconds * 1000, 0, false),
    aircraftSnapshot: SNAPSHOT,
    ...(isWatching ? { watchedFlight: FLIGHT } : {}),
  });
  return isLiveAircraftPayload(data) ? data : null;
};

describe("the layer of all aircraft", () => {
  it("is not there without any, nor at another time", () => {
    expect(layer.getState(createTimeContext(HEARD_AT_MS, 0, false)).visible).toBe(false);
    expect(payloadAt(-3600)).toBeNull();
    expect(payloadAt(3600)).toBeNull();
  });

  it("moves them on, and gives the same places again until then", () => {
    const first = payloadAt(0)!;
    expect(payloadAt(4.9)!.lonLat).toBe(first.lonLat);
    const later = payloadAt(600)!;
    expect(later.lonLat).not.toBe(first.lonLat);
    expect(later.lonLat[0]).toBeCloseTo(1, 6);
  });

  it("leaves out the watched one, which has a mark of its own", () => {
    expect(payloadAt(0)!.aircraft).toHaveLength(2);
    expect(payloadAt(0, true)!.aircraft.map(({ aircraft }) => aircraft)).toEqual(["abc123"]);
  });

  it("credits who heard them", () => {
    expect(payloadAt(0)!.credit).toContain("https://opensky-network.org");
  });
});
