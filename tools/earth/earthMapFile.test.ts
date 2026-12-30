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
import { type EarthMap, decodeEarthMap } from "../../src/core/earthMap";
import type { MapLine } from "../../src/core/mapLine";
import { encodeEarthMap } from "./earthMapFile";
import { joinLines } from "./joinLines";

const pointsOf = (line: MapLine): number[] =>
  [...line.lonLat[0]!].map((v) => Math.round(v * 100) / 100);
const bundled = (name: string): EarthMap =>
  decodeEarthMap(new Uint8Array(gunzipSync(readFileSync(`src/assets/earth/${name}.bin`))));

const isNearIn = (
  { lines }: EarthMap,
  kind: string,
  lon: number,
  lat: number,
  withinDeg: number,
): boolean =>
  lines[kind]!.some((line) => {
    const points = pointsOf(line);
    return points.some((_, i) => {
      if (i % 2 === 1 || i + 3 >= points.length) {
        return false;
      }
      const [x0, y0, x1, y1] = points.slice(i, i + 4) as [number, number, number, number];
      const length2 = (x1 - x0) ** 2 + (y1 - y0) ** 2;
      const along = Math.max(
        0,
        Math.min(1, ((lon - x0) * (x1 - x0) + (lat - y0) * (y1 - y0)) / length2),
      );
      return Math.hypot(x0 + along * (x1 - x0) - lon, y0 + along * (y1 - y0) - lat) < withinDeg;
    });
  });

describe("earth map file", () => {
  it("gives back lines by kind, and labels", () => {
    const labels = [{ lonDeg: 10, latDeg: -20, radiusDeg: 5, text: "Åland" }];
    const map = decodeEarthMap(
      encodeEarthMap(
        [
          { kind: "b", lonLat: [179.5, -10, 180.25, -12.34, 181, -10] },
          { kind: "a", lonLat: [-170, 80, -160, 80] },
          { kind: "b", lonLat: [0, 0, -1, 1] },
        ],
        labels,
      ),
    );
    expect(map.labels).toEqual(labels);
    expect(map.lines.a!.map(pointsOf)).toEqual([[-170, 80, -160, 80]]);
    expect(map.lines.b!.map(pointsOf)).toEqual([
      [179.5, -10, 180.25, -12.34, 181, -10],
      [0, 0, -1, 1],
    ]);
    expect(map.lines.b![0]!.bounds.east).toBe(181);
  });

  it("gives back places", () => {
    const places = [
      { lonDeg: 2.35, latDeg: 48.86, name: "Paris", isCapital: true, minZoom: 2 },
      { lonDeg: -46.63, latDeg: -23.56, name: "São Paulo", isCapital: false, minZoom: 3.7 },
    ];
    expect(decodeEarthMap(encodeEarthMap([], [], places)).places).toEqual(places);
  });

  it("leaves out points that add nothing, and lines that come to nothing", () => {
    const { lines } = decodeEarthMap(
      encodeEarthMap([
        { kind: "a", lonLat: [0, 0, 1, 0.001, 2, 0] },
        { kind: "a", lonLat: [5, 5, 5.001, 5.001] },
      ]),
    );
    expect(lines.a!.map(pointsOf)).toEqual([[0, 0, 2, 0]]);
  });
});

describe("joining lines", () => {
  const joined = (...lines: number[][]) =>
    joinLines(lines.map((lonLat) => ({ kind: "a", lonLat }))).map((line) => line.lonLat);

  it("joins ends that meet, whichever way the lines run", () => {
    expect(joined([1, 0, 2, 0], [1, 0, 0, 0], [3, 0, 2, 0])).toEqual([[0, 0, 1, 0, 2, 0, 3, 0]]);
  });

  it("keeps lines apart where three meet, and closes a loop once", () => {
    expect(joined([0, 0, 1, 0], [1, 0, 2, 0], [1, 0, 1, 1])).toHaveLength(3);
    const [loop, ...rest] = joined([0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 0]);
    expect(rest).toEqual([]);
    expect(loop).toHaveLength(8);
  });

  it("leaves lines that run against each other apart when they may not turn", () => {
    const lines = [[1, 0, 2, 0], [0, 0, 1, 0], [3, 0, 2, 0]].map((lonLat) => ({ kind: "a", lonLat }));
    expect(joinLines(lines, { mayTurn: false }).map((line) => line.lonLat)).toEqual([
      [0, 0, 1, 0, 2, 0],
      [3, 0, 2, 0],
    ]);
  });

  it("does not jump where lines meet at 180°", () => {
    expect(joined([170, 0, 180, 0], [-180, 0, -170, 0])).toEqual([[170, 0, 180, 0, 190, 0]]);
  });

  it("does not join lines of different kinds", () => {
    expect(
      joinLines([
        { kind: "a", lonLat: [0, 0, 1, 0] },
        { kind: "b", lonLat: [1, 0, 2, 0] },
      ]),
    ).toHaveLength(2);
  });
});

describe("bundled country borders", () => {
  const map = bundled("country-borders");
  const isNear = (kind: string, lon: number, lat: number, withinDeg: number) =>
    isNearIn(map, kind, lon, lat, withinDeg);

  it("has the 49th parallel, Egypt and Libya, and Spain and Portugal as agreed", () => {
    expect(isNear("agreed", -110, 49, 0.03)).toBe(true);
    expect(isNear("agreed", 25, 26, 0.05)).toBe(true);
    expect(isNear("agreed", -7, 41.95, 0.15)).toBe(true);
    expect(isNear("agreed", -40, 0, 5)).toBe(false);
  });

  it("has the line of control in Kashmir and the east of Egypt and Sudan as disputed", () => {
    expect(isNear("disputed", 75.25, 34.6, 0.1)).toBe(true);
    expect(isNear("disputed", 35.5, 22, 0.05)).toBe(true);
    expect(isNear("agreed", 35.5, 22, 0.05)).toBe(false);
    expect(isNear("agreed", 28, 22, 0.05)).toBe(true);
  });
});

describe("bundled tectonic plates", () => {
  const map = bundled("tectonic-plates");

  it("knows what happens at well-known boundaries", () => {
    expect(isNearIn(map, "spreading", -26.6, 37.5, 5)).toBe(true); // Mid-Atlantic Ridge
    expect(isNearIn(map, "spreading", 29.5, -6, 1.5)).toBe(true); // East African Rift
    expect(isNearIn(map, "transform", -120.4, 35.9, 0.7)).toBe(true); // San Andreas Fault
    expect(isNearIn(map, "collision", 84, 28, 1.5)).toBe(true); // Himalaya
    expect(isNearIn(map, "subduction", 142.6, 11.4, 1)).toBe(true); // Mariana Trench
    expect(isNearIn(map, "subduction", 0, 0, 5)).toBe(false);
  });

  /** Points at the middle of steps of subduction near a place, to the side the teeth go. */
  const isUpperPlate = (from: [number, number], to: [number, number]): boolean => {
    const sides = map.lines.subduction!.flatMap((line) => {
      const points = pointsOf(line);
      return points.flatMap((_, i) => {
        if (i % 2 === 1 || i + 3 >= points.length) {
          return [];
        }
        const [x0, y0, x1, y1] = points.slice(i, i + 4) as [number, number, number, number];
        const isHere = Math.hypot((x0 + x1) / 2 - from[0], (y0 + y1) / 2 - from[1]) < 2;
        const isLeft = (x1 - x0) * (to[1] - y0) - (y1 - y0) * (to[0] - x0) > 0;
        return isHere ? [isLeft] : [];
      });
    });
    expect(sides.length).toBeGreaterThan(0);
    return sides.every(Boolean);
  };

  it("has the plate that stays up on the left", () => {
    expect(isUpperPlate([-71.5, -22], [-65, -22])).toBe(true); // South America over Nazca
    expect(isUpperPlate([143.5, 39], [140, 40])).toBe(true); // Japan over the Pacific
    expect(isUpperPlate([148, 18], [145, 18])).toBe(true); // Mariana over the Pacific
    expect(isUpperPlate([105, -8.5], [107, -5])).toBe(true); // Java over Australia
    expect(isUpperPlate([-100, 16.2], [-98, 19])).toBe(true); // Mexico over Cocos
    expect(isUpperPlate([-71.5, -22], [-80, -22])).toBe(false);
  });

  it("names the great plates where they are", () => {
    const named = Object.fromEntries(map.labels.map((label) => [label.text, label]));
    expect(named["Pacific"]!.radiusDeg).toBeGreaterThan(30);
    expect(Math.hypot(named["Australia"]!.lonDeg - 135, named["Australia"]!.latDeg + 28)).toBeLessThan(10);
    expect(map.labels.length).toBeGreaterThan(40);
  });

  it("has the cities of the world, the greatest first, with the capitals of today", () => {
    const { places } = bundled("cities");
    const zooms = places.map(({ minZoom }) => minZoom);
    expect(zooms).toEqual([...zooms].sort((a, b) => a - b));
    const find = (name: string) => places.find((place) => place.name === name);
    expect(find("Paris")).toMatchObject({ isCapital: true });
    expect(Math.abs(find("Paris")!.lonDeg - 2.35)).toBeLessThan(0.05);
    for (const name of ["Astana", "Abuja", "Dodoma", "Juba", "Naypyidaw", "Pretoria"]) {
      expect(find(name), name).toMatchObject({ isCapital: true });
    }
    for (const name of ["Lagos", "Johannesburg", "Yangon", "Sydney"]) {
      expect(find(name), name).toMatchObject({ isCapital: false });
    }
  });
});
