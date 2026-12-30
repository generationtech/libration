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
import { OCEAN_CURRENTS } from "./oceanCurrentNames";
import { placeCurrentNames } from "./oceanCurrentsLib";

const map = decodeEarthMap(
  new Uint8Array(gunzipSync(readFileSync("src/assets/earth/ocean-currents.bin"))),
);

/** Steps of the lines close to a place: how well each goes a given way, from -1 to 1, and its kind. */
function stepsNear(lonDeg: number, latDeg: number, [east, north]: readonly [number, number]) {
  const wanted = Math.hypot(east, north);
  return Object.entries(map.lines).flatMap(([kind, lines]) =>
    lines.flatMap(({ lonLat: [first] }) => {
      const steps: { kind: string; agreement: number; awayDeg: number }[] = [];
      for (let i = 0; i + 3 < first!.length; i += 2) {
        const [x0, y0, x1, y1] = first!.slice(i, i + 4) as unknown as [number, number, number, number];
        const away = Math.abs((x0 + x1) / 2 - lonDeg) % 360;
        const awayDeg = Math.hypot(Math.min(away, 360 - away), (y0 + y1) / 2 - latDeg);
        const agreement =
          ((x1 - x0) * east + (y1 - y0) * north) / (Math.hypot(x1 - x0, y1 - y0) * wanted);
        steps.push({ kind, agreement, awayDeg });
      }
      return steps;
    }),
  );
}

describe("bundled ocean currents", () => {
  it.each(OCEAN_CURRENTS)("has the $text where it is, going its way", (current) => {
    const { lonDeg, latDeg, toward, warmth } = current;
    const near = stepsNear(lonDeg, latDeg, toward).filter(({ awayDeg }) => awayDeg < 4);
    const along = near.filter(({ agreement }) => agreement > 0.7);
    expect(along.length).toBeGreaterThan(0);
    if (warmth) {
      expect(along.some(({ kind }) => kind.startsWith(warmth))).toBe(true);
      expect(along.some(({ kind }) => kind.startsWith(warmth === "warm" ? "cold" : "warm"))).toBe(false);
    }
  });

  it("has the Gulf Stream, the Kuroshio, and the Agulhas Current as strong", () => {
    for (const { lonDeg, latDeg, toward } of OCEAN_CURRENTS.filter(({ text }) =>
      ["Gulf Stream", "Kuroshio", "Agulhas Current"].includes(text),
    )) {
      const near = stepsNear(lonDeg, latDeg, toward).filter(({ awayDeg }) => awayDeg < 4);
      expect(near.some(({ kind }) => kind === "warmStrong")).toBe(true);
    }
  });

  it("has every name, close to its current", () => {
    expect(map.labels.map(({ text }) => text)).toEqual(OCEAN_CURRENTS.map(({ text }) => text));
    map.labels.forEach(({ lonDeg, latDeg }, i) => {
      expect(Math.abs(lonDeg - OCEAN_CURRENTS[i]!.lonDeg)).toBeLessThanOrEqual(18.01);
      expect(Math.abs(latDeg - OCEAN_CURRENTS[i]!.latDeg)).toBeLessThanOrEqual(6.01);
    });
  });
});

describe("placing the names of currents", () => {
  const sea = {
    columns: 360,
    rows: 180,
    cellDeg: 1,
    west: -179.5,
    south: -89.5,
    values: new Float64Array(360 * 180),
  };
  const name = { text: "Current", lonDeg: 0, latDeg: 0, radiusDeg: 30 };

  it("leaves a name in a clear place", () => {
    expect(placeCurrentNames([name], [], sea)).toEqual([name]);
  });

  it("moves names off lines and off each other", () => {
    const lonLat = Array.from({ length: 81 }, (_, i) => [i - 40, 0]).flat();
    const [first, second] = placeCurrentNames([name, name], [{ kind: "even", lonLat }], sea);
    expect(Math.abs(first!.latDeg)).toBeGreaterThanOrEqual(1.5);
    expect(Math.abs(second!.latDeg)).toBeGreaterThanOrEqual(1.5);
    expect(
      Math.abs(first!.latDeg - second!.latDeg) > 3 || Math.abs(first!.lonDeg - second!.lonDeg) > 9.8,
    ).toBe(true);
  });

  it("moves a name to the side where the sea is", () => {
    const lonLat = Array.from({ length: 81 }, (_, i) => [0, (i - 40) / 4]).flat();
    const placed = (isLand: (column: number) => boolean) => {
      const values = sea.values.map((_, i) => (isLand(i % 360) ? NaN : 0));
      return placeCurrentNames([name], [{ kind: "even", lonLat }], { ...sea, values })[0]!;
    };
    expect(placed((column) => column < 180).lonDeg).toBeGreaterThan(0);
    expect(placed((column) => column >= 180).lonDeg).toBeLessThan(0);
  });
});
