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
import { areaDates, dateBoundaries, shortDateName } from "./civilDates";
import { createAreaOffsetsReader } from "./timeZoneClocks";
import { decodeTimeZoneMap, NO_AREA, type TimeZoneMap, type TimeZoneMapLine } from "./timeZoneMap";
import { outlineAreas, type MapOutline } from "./timeZoneMapOutline";

const map = decodeTimeZoneMap(
  gunzipSync(readFileSync("src/assets/timezones/time-zone-map.bin")),
);
const readOffsets = createAreaOffsetsReader();
const at = (iso: string) => {
  const utcMs = Date.parse(iso);
  const offsets = readOffsets(map, utcMs);
  const dates = areaDates(offsets, utcMs);
  return { offsets, dates, ...dateBoundaries(map, offsets, dates) };
};
const zone = (name: string) =>
  map.areas.findIndex((area) => "zones" in area && area.zones.join() === name);

describe("dates around the Earth", () => {
  it("are three for two hours a day, and two otherwise", () => {
    const count = (iso: string) => new Set(at(iso).dates.flat()).size;
    expect(count("2026-07-15T09:59:00Z")).toBe(2);
    expect(count("2026-07-15T11:00:00Z")).toBe(3);
    expect(count("2026-07-15T12:00:00Z")).toBe(2);
  });

  it("have names", () => {
    const { dates } = at("2026-07-15T17:20:00Z");
    expect(dates[zone("Asia/Kolkata")]!.map(shortDateName)).toEqual(["Wed 15"]);
    expect(dates[zone("Asia/Tokyo")]!.map(shortDateName)).toEqual(["Thu 16"]);
  });

  it("keep the date line in place while midnight goes around", () => {
    const [early, late] = [at("2026-07-15T03:00:00Z"), at("2026-07-15T17:20:00Z")];
    expect(late.dateLine).toEqual(early.dateLine);
    expect(late.midnight).not.toEqual(early.midnight);
    // The South Pole keeps the time of New Zealand, so there the date changes around the Pole as well.
    const lines = late.dateLine.filter(({ bounds }) => bounds.north > -60);
    const meridians = lines.flatMap(({ bounds }) => [
      Math.abs(bounds.west),
      Math.abs(bounds.east),
    ]);
    expect(Math.min(...meridians)).toBeGreaterThan(140);
  });

  it("have a line wherever two of them meet", () => {
    const { dates, dateLine, midnight } = at("2026-07-15T17:20:00Z");
    const drawn = new Set([...dateLine, ...midnight]);
    const missing = map.lines.filter(
      (line) =>
        line.left !== NO_AREA &&
        line.right !== NO_AREA &&
        dates[line.left]!.length > 0 &&
        dates[line.right]!.length > 0 &&
        dates[line.left]!.join() !== dates[line.right]!.join() &&
        !drawn.has(line),
    );
    expect(missing).toEqual([]);
  });
});

/** Twice the area in square degrees, positive for a run with its inside on the left. */
function signedArea(outlines: readonly MapOutline[]): number {
  let sum = 0;
  for (const { steps } of outlines) {
    const points = steps.flatMap(({ line, isReversed, shiftDeg }) => {
      const flat = line.lonLat[0]!;
      const run = Array.from({ length: flat.length / 2 }, (_, i) => [
        flat[i * 2]! + shiftDeg,
        flat[i * 2 + 1]!,
      ]);
      return isReversed ? run.reverse() : run;
    });
    points.forEach(([x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length]!;
      sum += x! * nextY! - nextX! * y!;
    });
  }
  return sum / 2;
}

describe("outlineAreas", () => {
  it("closes every outline of the real map", () => {
    const { dates } = at("2026-07-15T17:20:00Z");
    const outlines = outlineAreas(map, (area) => (dates[area]![0] ?? 0) % 2 !== 0);
    const position = (step: MapOutline["steps"][number], end: "first" | "last") => {
      const flat = step.line.lonLat[0]!;
      const i = (end === "first") === step.isReversed ? flat.length - 2 : 0;
      return [flat[i]! + step.shiftDeg, flat[i + 1]];
    };
    expect(outlines.length).toBeGreaterThan(0);
    for (const { steps } of outlines) {
      steps.forEach((step, i) => {
        expect(position(steps[(i + 1) % steps.length]!, "first")).toEqual(position(step, "last"));
      });
    }
  });

  it("covers the whole map with all areas, and nothing twice", () => {
    const all = signedArea(outlineAreas(map, () => true));
    expect(all).toBeCloseTo(360 * 180, 0);
    const isEven = (area: number) => area % 2 === 0;
    const halves =
      signedArea(outlineAreas(map, isEven)) + signedArea(outlineAreas(map, (area) => !isEven(area)));
    expect(halves).toBeCloseTo(all, 0);
  });

  it("puts an area at both ends of the map when it reaches across 180°", () => {
    const line = (left: number, right: number, ...points: number[]): TimeZoneMapLine => ({
      left,
      right,
      lonLat: [Float32Array.from(points)],
      bounds: {
        west: Math.min(points[0]!, points[2]!),
        east: Math.max(points[0]!, points[2]!),
        north: 90,
        south: -90,
      },
    });
    const twoAreas: TimeZoneMap = {
      release: "test",
      areas: [{ zones: ["a"] }, { zones: ["b"] }],
      labels: [],
      lines: [
        line(0, 0, -180, 90, -180, -90),
        line(1, 0, -90, 90, -90, -90),
        line(0, 1, 90, 90, 90, -90),
        line(NO_AREA, 0, -180, 90, -90, 90),
        line(NO_AREA, 1, -90, 90, 90, 90),
        line(NO_AREA, 0, 90, 90, 180, 90),
        line(0, NO_AREA, -180, -90, -90, -90),
        line(1, NO_AREA, -90, -90, 90, -90),
        line(0, NO_AREA, 90, -90, 180, -90),
      ],
    };
    const outlines = outlineAreas(twoAreas, (area) => area === 0);
    expect(outlines.map(({ bounds }) => [bounds.west, bounds.east]).sort((a, b) => a[0]! - b[0]!)).toEqual([
      [-180, -90],
      [90, 180],
    ]);
    expect(signedArea(outlines)).toBe(180 * 180);
  });
});
