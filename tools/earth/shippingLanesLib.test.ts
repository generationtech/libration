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
import { decodeEarthMap } from "../../src/core/earthMap";
import { distanceKm, greatCircleLonLat, type LonLat } from "../../src/core/greatCircle";
import { createSeaGrid, createSeaWays, isLand, type Ring } from "./shippingLanesLib";
import { NARROWS, PASSAGES, PORTS, TRADES } from "./shippingTrades";

const LIMITS = { northDeg: 60, southDeg: -60 };
const at = (latDeg: number, lonDeg: number): LonLat => ({ latDeg, lonDeg });
const box = (west: number, south: number, east: number, north: number): Ring => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
];
const PLACES = { West: at(0.5, -20.5), East: at(0.5, 30.5) };
/** From 0 to 10 degrees east, and further south than north. */
const WALL = [box(0.1, -39.9, 9.9, 29.9)];

describe("ways by sea", () => {
  it("go straight over open water, and over the date line", () => {
    const grid = createSeaGrid([[box(60.1, 10.1, 61.9, 11.9)]], 1);
    const ends = { a: at(-20, 170), b: at(-30, -160) };
    expect(createSeaWays(grid, ends, [], LIMITS).wayBetween("a", "b")).toEqual([ends.a, ends.b]);
  });

  it("go around land by the shorter side, close to its corners, and never over it", () => {
    const grid = createSeaGrid([WALL], 1);
    const way = createSeaWays(grid, PLACES, [], LIMITS).wayBetween("West", "East");
    const line = greatCircleLonLat(way);
    const points = Array.from({ length: line.length / 2 }, (_, i) =>
      at(line[2 * i + 1]!, line[2 * i]!),
    );
    expect(points.some((point) => isLand(grid, point))).toBe(false);
    expect(way.slice(1, -1).every(({ latDeg }) => latDeg > 29 && latDeg < 32)).toBe(true);
  });

  it("take a passage through land when that is shorter", () => {
    const canal = [at(0.5, -2), at(0.5, 5), at(0.5, 12)];
    const way = createSeaWays(createSeaGrid([WALL], 1), PLACES, [canal], LIMITS);
    expect(way.wayBetween("West", "East")).toEqual([PLACES.West, ...canal, PLACES.East]);
  });

  it("do not start in water that the grid cuts off", () => {
    const withPond = [...WALL, box(4.1, 4.1, 6.9, 6.9)];
    expect(isLand(createSeaGrid([withPond], 1), at(5.5, 5.5))).toBe(true);
  });

  it("are refused when there is none", () => {
    const withLake = [box(0.1, -39.9, 29.9, 29.9), box(5, -10, 25, 10)];
    const ways = createSeaWays(
      createSeaGrid([withLake], 1),
      { Lake: at(0.5, 15.5), Sea: at(0.5, -20.5) },
      [],
      LIMITS,
    );
    expect(() => ways.wayBetween("Lake", "Sea")).toThrow("No way by sea from Lake to Sea");
  });
});

describe("the listed trades", () => {
  it("are between listed ports, each pair once", () => {
    const pairs = Object.entries(TRADES).flatMap(([from, to]) => to.map((port) => [from, port]));
    expect(pairs.flat().filter((port) => !(port in PORTS))).toEqual([]);
    const keys = pairs.map((pair) => [...pair].sort().join(" – "));
    expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
    expect(Object.keys(PORTS).filter((port) => !pairs.flat().includes(port))).toEqual([]);
  });

  it("have passages at the named straits and canals", () => {
    for (const [name, narrows] of Object.entries(NARROWS)) {
      const km = Math.min(...PASSAGES.flat().map((point) => distanceKm(point, narrows)));
      expect(km, name).toBeLessThan(35);
    }
  });
});

describe("the shipped shipping lanes", () => {
  const map = decodeEarthMap(
    new Uint8Array(gunzipSync(readFileSync("src/assets/earth/shipping-lanes.bin"))),
  );
  const STEPS = 8;
  /** Along each piece of line, as pieces are longer than straits are wide. */
  const kmFrom = (rank: string, place: LonLat): number =>
    Math.min(
      ...map.lines[rank]!.flatMap(({ lonLat }) =>
        lonLat.flatMap((part) =>
          Array.from({ length: (part.length / 2 - 1) * STEPS + 1 }, (_, i) => {
            const from = 2 * Math.min(Math.floor(i / STEPS), part.length / 2 - 2);
            const along = i / STEPS - from / 2;
            const between = (k: number) =>
              part[from + k]! + along * (part[from + k + 2]! - part[from + k]!);
            return distanceKm(at(between(1), between(0)), place);
          }),
        ),
      ),
    );

  it("have their main lane from Europe to East Asia through the four narrows", () => {
    for (const name of [
      "Strait of Dover",
      "Strait of Gibraltar",
      "Suez Canal",
      "Bab-el-Mandeb",
      "Strait of Malacca",
    ]) {
      expect(kmFrom("main", NARROWS[name]!), name).toBeLessThan(35);
    }
  });

  it("reach every port, and round the Cape of Good Hope and Cape Horn", () => {
    const kmFromAny = (place: LonLat) =>
      Math.min(...Object.keys(map.lines).map((rank) => kmFrom(rank, place)));
    for (const [name, port] of Object.entries(PORTS)) {
      expect(kmFromAny(port), name).toBeLessThan(10);
    }
    expect(kmFromAny(at(-35, 20))).toBeLessThan(120);
    expect(kmFromAny(at(-56.2, -67.3))).toBeLessThan(120);
  });

  it("name the narrows, then the ports", () => {
    expect(map.places.map(({ name }) => name)).toEqual([
      ...Object.keys(NARROWS),
      ...Object.keys(PORTS),
    ]);
  });
});
