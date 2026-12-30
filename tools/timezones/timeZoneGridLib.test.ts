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


import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodeTimeZoneGrid, timeZonesAt } from "../../src/core/timeZoneGrid";
import { REFERENCE_CITIES } from "../../src/data/referenceCities";
import { encodeTimeZoneGrid, rasterizeZones, type Ring } from "./timeZoneGridLib";

const box = (west: number, south: number, east: number, north: number): Ring => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
];

describe("a grid made from polygons", () => {
  const shapes = [
    { name: "A/West", rings: [box(-180, -90, 0, 90), box(-90, 10, -60, 40)] },
    { name: "A/Hole", rings: [box(-90, 10, -60, 40)] },
    { name: "A/Slant", rings: [[[20, 0], [60, 40], [100, 0], [20, 0]]] },
    { name: "A/Claim", rings: [box(55, 5, 65, 15)] },
  ];
  const grid = decodeTimeZoneGrid(encodeTimeZoneGrid(rasterizeZones(shapes, 180), "test"));
  const at = (latDeg: number, lonDeg: number) => timeZonesAt(grid, { latDeg, lonDeg });

  it("gives each place its zone", () => {
    expect(grid.release).toBe("test");
    expect(at(-45, -100)).toEqual(["A/West"]);
    expect(at(25, -75)).toEqual(["A/Hole"]);
    expect(at(30.5, 60)).toEqual(["A/Slant"]);
    expect(at(30.5, 40)).toEqual([]);
    expect(at(0, 150)).toEqual([]);
  });

  it("gives a place claimed twice both", () => {
    expect(at(10, 60)).toEqual(["A/Claim", "A/Slant"]);
  });

  it("takes any longitude, and the poles", () => {
    expect(at(90, -180)).toEqual(["A/West"]);
    expect(at(-90, 180)).toEqual(["A/West"]);
    expect(at(0, 270)).toEqual(["A/West"]);
  });

  it("reads back every run it wrote", () => {
    const made = rasterizeZones(shapes, 90);
    const read = decodeTimeZoneGrid(encodeTimeZoneGrid(made, "test"));
    const rows = made.rows.map((_, row) => {
      const runs: number[][] = [];
      for (let i = read.rowStarts[row]!; i < read.rowStarts[row + 1]!; i++) {
        runs.push([read.columns[i]!, read.areaOfRun[i]!]);
      }
      return runs;
    });
    expect(rows).toEqual(made.rows);
  });
});

describe("the bundled grid", () => {
  const grid = decodeTimeZoneGrid(
    gunzipSync(readFileSync("src/assets/timezones/time-zone-grid.bin")),
  );

  it.each([
    ["Paris", 48.86, 2.35, ["Europe/Paris"]],
    ["Knoxville", 35.96, -83.92, ["America/New_York"]],
    ["Phoenix", 33.45, -112.07, ["America/Phoenix"]],
    ["Tuba City, in the Navajo Nation", 36.13, -111.24, ["America/Denver"]],
    ["Taveuni, on the date line", -16.8, -179.99, ["Pacific/Fiji"]],
    ["Ürümqi, on two clocks", 43.8, 87.6, ["Asia/Shanghai", "Asia/Urumqi"]],
    ["the Atlantic", 30, -40, []],
  ])("knows %s", (_, latDeg, lonDeg, zones) => {
    expect(timeZonesAt(grid, { latDeg, lonDeg })).toEqual(zones);
  });

  it("agrees with the zone of every reference city", () => {
    const wrong = REFERENCE_CITIES.filter(
      ({ latitude: latDeg, longitude: lonDeg, timeZone }) =>
        !timeZonesAt(grid, { latDeg, lonDeg }).includes(timeZone),
    ).map((city) => `${city.name}: ${city.timeZone}, not ${timeZonesAt(grid, { latDeg: city.latitude, lonDeg: city.longitude }).join()}`);
    expect(wrong).toEqual([]);
  });

  it("names only zones that this engine knows, but for the newest", () => {
    const unknown = [...new Set(grid.areas.flat())].filter((timeZone) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone });
        return false;
      } catch {
        return true;
      }
    });
    expect(unknown.length).toBeLessThan(3);
  });
});
