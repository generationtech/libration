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
import type { MapPlace } from "./earthMap";
import { flightText } from "./flightText";
import type { WatchedFlight } from "./watchedFlight";
import { flightPoint as at, watchedFlight } from "./watchedFlight.testSupport";

const MINUTE = 60_000;
const city = (name: string, lonDeg: number, latDeg: number): MapPlace => ({
  name,
  lonDeg,
  latDeg,
  isCapital: false,
  minZoom: 2,
});
const PLACES = [city("New York", -74, 40.7), city("Cork", -8.5, 51.9), city("Frankfurt", 8.7, 50.1)];

function say(flight: WatchedFlight, minutes: number, places = PLACES) {
  const { status, facts } = flightText(flight, {
    nowMs: minutes * MINUTE,
    places,
    clock: (utcMs) => `minute ${utcMs / MINUTE}`,
  });
  return { status, ...Object.fromEntries(facts.map(({ name, value }) => [name, value])) };
}

describe("flightText", () => {
  const start = [at(0, -73.8, 40.6, true), at(2, -73.7, 40.6), at(8, -73, 41)];
  const over = [...start, at(300, -9, 51), at(304, -8.5, 51)];
  const landed = [...over, at(400, 8.5, 50), at(404, 8.6, 50, true)];

  it("says where it is, how high and fast, and where it came from", () => {
    const flight = {
      ...watchedFlight(over, { climbFtMin: -900 }),
      typeName: "AIRBUS A-350-900",
      registration: "D-AIXD",
    };
    expect(say(flight, 304)).toEqual({
      status: "In the air, 100 km south of Cork.",
      Altitude: "35,000 ft (10,670 m), descending",
      Speed: "480 kt (890 km/h)",
      "Took off": "New York, minute 0",
      Aircraft: "Airbus A-350-900, D-AIXD",
      "Call sign": "DLH401",
    });
  });

  it("gives no altitude or speed where it only guesses", () => {
    const text = say(watchedFlight(over), 100);
    expect(text.status).toContain("no receiver heard it");
    expect(text).not.toHaveProperty("Altitude");
    expect(text).not.toHaveProperty("Speed");
  });

  it("says how long ago it was last heard", () => {
    expect(say(watchedFlight(over), 404).status).toContain("Last heard 1 h 40 min ago");
  });

  it("says where it landed", () => {
    expect(say(watchedFlight(landed), 420)).toMatchObject({
      status: "Landed: Frankfurt.",
      Landed: "Frankfurt, minute 404",
    });
  });

  it("does without cities until they are loaded, and without a take-off nobody heard", () => {
    expect(say(watchedFlight(over.slice(3)), 304, [])).toEqual({
      status: "In the air.",
      Altitude: "35,000 ft (10,670 m)",
      Speed: "480 kt (890 km/h)",
      "First heard": "minute 300",
      Aircraft: "Not known",
      "Call sign": "DLH401",
    });
  });

  it("explains why it is not on the map at another time", () => {
    expect(say(watchedFlight(over), -5).status).toContain("first heard at minute 0");
    expect(say(watchedFlight(over), 3000).status).toContain("more than a day");
  });
});
