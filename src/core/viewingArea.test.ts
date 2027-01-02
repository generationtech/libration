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
import { distanceKm } from "./greatCircle";
import { viewingArea, viewingRadiusDeg, viewingRadiusKm } from "./viewingArea";

function points({ edge }: ReturnType<typeof viewingArea>) {
  return Array.from({ length: edge.length / 2 }, (_, i) => ({
    lonDeg: edge[i * 2]!,
    latDeg: edge[i * 2 + 1]!,
  }));
}

describe("viewingArea", () => {
  it("grows with height, to almost half of the Earth", () => {
    expect(viewingRadiusKm(400)).toBeCloseTo(2201, -1);
    expect(viewingRadiusDeg(35_786)).toBeCloseTo(81.3, 1);
    expect(viewingRadiusDeg(0)).toBe(0);
  });

  it.each([
    ["at the equator", { lonDeg: 10, latDeg: 0 }, 400, null],
    ["over the edge of the map", { lonDeg: 179, latDeg: 41 }, 400, null],
    ["around the north pole", { lonDeg: -30, latDeg: 80 }, 800, 90],
    ["around the south pole", { lonDeg: 120, latDeg: -60 }, 20_200, -90],
    ["with the pole almost on the edge", { lonDeg: 0, latDeg: 90 - viewingRadiusDeg(400) - 0.001 }, 400, null],
  ] as const)("has its edge equally far all around: %s", (_, below, heightKm, pole) => {
    const area = viewingArea(below, heightKm);
    const edge = points(area);
    expect(area.pole).toBe(pole);
    for (const point of edge) {
      expect(distanceKm(point, below)).toBeCloseTo(viewingRadiusKm(heightKm), 3);
    }
    const aroundDeg = edge[edge.length - 1]!.lonDeg - edge[0]!.lonDeg;
    expect(Math.abs(aroundDeg)).toBeCloseTo(pole === null ? 0 : 360, 6);
    if (pole !== null) {
      // It starts and ends on the far side of that pole.
      expect(Math.sign(edge[0]!.latDeg)).toBe(Math.sign(pole));
    }
  });
});
