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
    expect(joined([1, 0, 2, 0], [1, 0, 0, 0], [3, 0, 2, 0])).toEqual([[3, 0, 2, 0, 1, 0, 0, 0]]);
  });

  it("keeps lines apart where three meet, and closes a loop once", () => {
    expect(joined([0, 0, 1, 0], [1, 0, 2, 0], [1, 0, 1, 1])).toHaveLength(3);
    const [loop, ...rest] = joined([0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 0]);
    expect(rest).toEqual([]);
    expect(loop).toHaveLength(8);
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
  const { lines } = bundled("country-borders");
  const isNear = (kind: string, lon: number, lat: number, withinDeg: number): boolean =>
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
