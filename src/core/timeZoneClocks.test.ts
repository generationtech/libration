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
import { createAreaOffsetsReader, linesWhereClocksDiffer } from "./timeZoneClocks";
import { NO_AREA, type TimeZoneMap, type TimeZoneMapLine } from "./timeZoneMap";

const line = (left: number, right: number): TimeZoneMapLine => ({
  left,
  right,
  lonLat: [],
  bounds: { west: 0, east: 0, north: 0, south: 0 },
});
const map: TimeZoneMap = {
  release: "test",
  areas: [
    { zones: ["Europe/Paris"] },
    { zones: ["Africa/Lagos"] },
    { seaOffsetHours: 1 },
    { zones: ["Asia/Shanghai", "Asia/Urumqi"] },
    { zones: [] },
  ],
  labels: [],
  lines: [line(0, 1), line(0, 2), line(1, 2), line(1, 3), line(1, 4), line(NO_AREA, 1)],
};
const winter = Date.parse("2026-01-15T12:00:00Z");
const summer = Date.parse("2026-07-15T12:00:00Z");

describe("the clocks of a time zone map", () => {
  it("are read at the time shown, two where a place is disputed", () => {
    const read = createAreaOffsetsReader();
    expect(read(map, winter)).toEqual([[1], [1], [1], [6, 8], []]);
    expect(read(map, summer)[0]).toEqual([2]);
  });

  it("stay the same array until one changes", () => {
    const read = createAreaOffsetsReader();
    const change = Date.parse("2026-03-29T01:00:00Z");
    const before = read(map, change - 3_600_000);
    expect(read(map, change - 1)).toBe(before);
    expect(read(map, change)).not.toBe(before);
    expect(read(map, change)[0]).toEqual([2]);
  });

  it("have lines only between known clocks that differ", () => {
    const sides = (utcMs: number) =>
      linesWhereClocksDiffer(map, createAreaOffsetsReader()(map, utcMs)).map(({ left, right }) => [
        left,
        right,
      ]);
    expect(sides(winter)).toEqual([[1, 3]]);
    expect(sides(summer)).toEqual([[0, 1], [0, 2], [1, 3]]);
  });
});
