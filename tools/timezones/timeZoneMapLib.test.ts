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
import { seaOffsetHours } from "../../src/core/dateLine";
import { decodeTimeZoneGrid, timeZonesAt } from "../../src/core/timeZoneGrid";
import { decodeTimeZoneMap, NO_AREA, type TimeZoneMap } from "../../src/core/timeZoneMap";
import { encodeTimeZoneGrid, rasterizeZones, type Ring } from "./timeZoneGridLib";
import {
  divideWorld,
  encodeTimeZoneMap,
  placeLabels,
  smoothLines,
  traceLines,
} from "./timeZoneMapLib";

const box = (west: number, south: number, east: number, north: number): Ring => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
];
const read = (name: string) =>
  new Uint8Array(gunzipSync(readFileSync(`src/assets/timezones/${name}.bin`)));

describe("a map made from a grid", () => {
  const shapes = [
    { name: "A/West", rings: [box(20, 10, 40, 40)] },
    { name: "A/East", rings: [box(40, 10, 60, 40)] },
  ];
  const grid = decodeTimeZoneGrid(encodeTimeZoneGrid(rasterizeZones(shapes, 180), "test"));
  const world = divideWorld(grid);
  const map = decodeTimeZoneMap(
    encodeTimeZoneMap(world, smoothLines(traceLines(world), 1), placeLabels(world, 1), "test"),
  );
  const zone = (name: string) =>
    map.areas.findIndex((area) => "zones" in area && area.zones[0] === name);

  it("has the line between two zones, straight and with each on its side", () => {
    const [west, east] = [zone("A/West"), zone("A/East")];
    const between = map.lines.filter(
      ({ left, right }) => [west, east].includes(left) && [west, east].includes(right),
    );
    expect(between).toHaveLength(1);
    const [{ left, bounds, lonLat }] = between as [TimeZoneMap["lines"][number]];
    expect(bounds).toEqual({ west: 40, east: 40, north: 40, south: 10 });
    expect(lonLat[0]).toHaveLength(4);
    const goesNorth = lonLat[0]![3]! > lonLat[0]![1]!;
    expect(left).toBe(goesNorth ? west : east);
  });

  it("labels each zone in its middle", () => {
    const label = map.labels.find(({ area }) => area === zone("A/West"))!;
    expect(Math.abs(label.lonDeg - 30)).toBeLessThan(2);
    expect(label.radiusDeg).toBeGreaterThan(8);
  });

  it("divides the sea by longitude, and closes it at the poles", () => {
    const sea = map.areas.flatMap((area) => ("seaOffsetHours" in area ? [area.seaOffsetHours] : []));
    expect(new Set(sea).size).toBe(27);
    expect(map.lines.some(({ left, right }) => left === NO_AREA || right === NO_AREA)).toBe(true);
  });
});

describe("the bundled map", () => {
  const grid = decodeTimeZoneGrid(read("time-zone-grid"));
  const map = decodeTimeZoneMap(read("time-zone-map"));

  it("comes from the bundled grid", () => {
    expect(map.release).toBe(grid.release);
  });

  it("has every label in the area it names", () => {
    const wrong = map.labels.filter((label) => {
      const area = map.areas[label.area]!;
      const zones = timeZonesAt(grid, label);
      return "zones" in area
        ? area.zones.join() !== zones.join()
        : zones.length > 0 || seaOffsetHours(label) !== area.seaOffsetHours;
    });
    expect(wrong).toEqual([]);
  });

  it("labels every band at sea in one row", () => {
    const row = map.labels.filter(
      ({ area, latDeg }) => latDeg === -55 && "seaOffsetHours" in map.areas[area]!,
    );
    expect(row.length).toBeGreaterThanOrEqual(22);
  });
});
