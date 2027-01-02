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
import { NO_ALERTS, type AlertSettings } from "../config/alertSettings";
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import { alertsAt, type AlertFacts, type Earthquake } from "./alerts";
import type { Storm, StormFix } from "./tropicalStorms";
import { firstVisiblePass, flightSamples } from "./visiblePass";
import { WORLD_GRID_COLUMNS, WORLD_GRID_ROWS, worldGridIndex } from "./worldGrid";

const NOW = Date.UTC(2027, 0, 2, 6);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const DENVER = { id: "city.denver", name: "Denver", lonDeg: -104.99, latDeg: 39.74 };
const TAMPA = { id: "pin-1", name: "Home", lonDeg: -82.46, latDeg: 27.95 };
const clock = (utcMs: number) => new Date(utcMs).toISOString().slice(11, 16);
const NOTHING: AlertFacts = { earthquakes: [], eruptions: [], storms: [], aurora: null, iss: null };

const tell = (
  facts: Partial<AlertFacts>,
  settings: Partial<AlertSettings>,
  places = [DENVER, TAMPA],
  nowMs = NOW,
) => alertsAt({ ...NOTHING, ...facts }, { ...NO_ALERTS, ...settings }, places, nowMs, clock);

describe("alerts of earthquakes", () => {
  const quake: Earthquake = {
    id: "q",
    lonDeg: 142.4,
    latDeg: 38.3,
    magnitude: 6.44,
    depthKm: 29.3,
    eventTimeMs: NOW - 10 * MINUTE,
    properties: { type: "earthquake", place: "70 km E of Sendai, Japan" },
  };
  const on = { earthquakes: { on: true, fromMagnitude: 6 } };

  it("say how strong it was, where, and when", () => {
    expect(tell({ earthquakes: [quake] }, on)).toEqual([
      {
        kind: "earthquakes",
        key: "earthquake:q",
        againAfterMs: null,
        title: "Earthquake of magnitude 6.4",
        details: ["70 km E of Sendai, Japan", "At 05:50, 29 km down"],
        at: { lonDeg: 142.4, latDeg: 38.3 },
        endMs: null,
      },
    ]);
  });

  it("leave out weaker ones, old ones, and what is no earthquake", () => {
    const others: Earthquake[] = [
      { ...quake, magnitude: 5.9 },
      { ...quake, eventTimeMs: NOW - 4 * HOUR },
      { ...quake, properties: { type: "explosion" } },
      { id: "x", lonDeg: 0, latDeg: 0 },
    ];
    expect(tell({ earthquakes: others }, on)).toEqual([]);
    expect(tell({ earthquakes: [quake] }, {})).toEqual([]);
  });

  it("may count only near the places, and name the nearest", () => {
    const near = { ...quake, id: "n", lonDeg: -105, latDeg: 41.5 };
    const told = tell({ earthquakes: [quake, near] }, { ...on, where: "near" });
    expect(told.map(({ key }) => key)).toEqual(["earthquake:n"]);
    expect(told[0]!.details[2]).toBe("200 km from Denver");
    expect(tell({ earthquakes: [near] }, { ...on, where: "near", nearKm: 100 })).toEqual([]);
    expect(tell({ earthquakes: [near] }, { ...on, where: "near" }, [])).toEqual([]);
  });
});

describe("alerts of eruptions", () => {
  const etna = { volcanoId: "211060", name: "Etna", endMs: null, lonDeg: 15, latDeg: 37.7 };

  it("tell of those that began lately and go on", () => {
    const told = tell(
      {
        eruptions: [
          { ...etna, startMs: NOW - 3 * DAY },
          { ...etna, volcanoId: "a", startMs: NOW - 40 * DAY },
          { ...etna, volcanoId: "b", startMs: NOW - 5 * DAY, endMs: NOW - DAY },
        ],
      },
      { eruptions: { on: true } },
    );
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({
      key: "eruption:211060",
      title: "New eruption: Etna",
      details: ["Etna, listed as erupting since 30 Dec 2026"],
    });
  });
});

describe("alerts of storms", () => {
  const fix = (hours: number, lonDeg: number, windKt: number): StormFix => ({
    timeMs: NOW + hours * HOUR,
    lonDeg,
    latDeg: 27,
    windKt,
    pressureHpa: null,
    reach: null,
  });
  const storm: Storm = {
    id: "s",
    name: "Milton",
    track: [fix(-12, -95, 80), fix(0, -92, 100)],
    forecast: [fix(0, -92, 100), fix(24, -86, 110), fix(36, -82.6, 90), fix(60, -74, 60)],
    issuedMs: NOW,
    isOver: false,
  };
  const on = { storms: { on: true }, nearKm: 250 };

  it("tell of one that is forecast to come near, by when it is nearest", () => {
    const told = tell({ storms: [storm] }, on);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({
      key: "storm:s:pin-1:ahead",
      title: "Hurricane Milton may come near Home",
      at: { lonDeg: -92, latDeg: 27 },
    });
    expect(told[0]!.details[0]).toMatch(/^The forecast has it 1\d0 km away in about (36 hours|2 days)$/);
    expect(told[0]!.details.slice(1)).toEqual(["Winds of 100 knots now", "Not a warning service"]);
  });

  it("tell of it again when it is there, and no more when it has gone", () => {
    const at = (hours: number) => tell({ storms: [storm] }, on, [TAMPA], NOW + hours * HOUR);
    expect(at(36).map(({ key, title }) => [key, title])).toEqual([
      ["storm:s:pin-1:near", "Hurricane Milton near Home"],
    ]);
    expect(at(55)).toEqual([]);
  });

  it("leave out what is no storm yet, is over, or stays away", () => {
    const weak = (fixes: readonly StormFix[]) => fixes.map((f) => ({ ...f, windKt: 25 }));
    const depression = { ...storm, track: weak(storm.track), forecast: weak(storm.forecast) };
    expect(tell({ storms: [depression] }, on)).toEqual([]);
    expect(tell({ storms: [{ ...storm, isOver: true }] }, on, undefined, NOW + HOUR)).toEqual([]);
    expect(tell({ storms: [storm] }, on, [DENVER])).toEqual([]);
  });
});

describe("alerts of auroras", () => {
  const TROMSO = { id: "t", name: "Tromsø", lonDeg: 18.96, latDeg: 69.65 };
  const grid = (chance: number) => {
    const values = new Uint8Array(WORLD_GRID_COLUMNS * WORLD_GRID_ROWS);
    values[worldGridIndex(19, 70)] = chance;
    return { values };
  };
  const at = (chance: number, hour: number) =>
    tell(
      { aurora: { grid: grid(chance), forecastMs: Date.UTC(2027, 2, 20, hour) } },
      { aurora: { on: true, fromChance: 30 } },
      [TROMSO],
    );

  it("need the chance and the dark", () => {
    expect(at(60, 23)[0]).toMatchObject({
      key: "aurora:t",
      againAfterMs: 12 * HOUR,
      title: "Aurora likely over Tromsø",
      details: ["A chance of 60 % at 23:00", "If the sky is clear and dark"],
    });
    expect(at(30, 23)[0]!.title).toBe("Aurora possible over Tromsø");
    expect(at(29, 23)).toEqual([]);
    expect(at(60, 11)).toEqual([]);
  });
});

describe("alerts of the ISS", () => {
  // The scenario has no orbit of the ISS; this one is as good.
  const iss = buildSatellitesScenario("tiangong").orbits[0]!;
  const from = Date.parse(SATELLITES_SCENARIO_UTC);
  const on = { iss: { on: true } };
  const at = (nowMs: number, places = [DENVER]) => tell({ iss }, on, places, nowMs);

  it("come shortly before it can be seen, and end with the pass", () => {
    let pass = null;
    for (let ms = from; !pass && ms < from + 30 * DAY; ms += 40 * MINUTE) {
      pass = firstVisiblePass(flightSamples(iss, ms, ms + 50 * MINUTE), DENVER);
    }
    const { startMs, endMs, highestDeg } = pass!;
    expect(at(startMs - 12 * MINUTE)).toEqual([]);
    const [told] = at(startMs - 8 * MINUTE);
    expect(told).toMatchObject({
      key: "iss:city.denver",
      title: "The ISS comes over Denver",
      endMs,
    });
    expect(told!.details[0]).toBe(
      `From ${clock(startMs)} to ${clock(endMs)}, up to ${Math.round(highestDeg)}° high`,
    );
    expect(told!.details[1]).toMatch(/^A bright point from the \w+ to the \w+, if the sky is clear$/);
    expect(at(endMs - MINUTE / 2)).toEqual([]);
    expect(at(startMs - 8 * MINUTE, [])).toEqual([]);
  });
});
