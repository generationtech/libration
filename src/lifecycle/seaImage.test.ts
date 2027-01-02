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
import { SEA_KINDS, SEA_STEPS, seaColor, seaValue } from "../core/seaInColor";
import { stepAt } from "../core/stepGrid";
import { gibsSeaSteps } from "./gibsSeaColorMaps";
import { paintSea } from "./seaImage";

describe("NASA's colors of the sea", () => {
  it("are read as every step there is, each once", () => {
    for (const kind of SEA_KINDS) {
      const steps = [...gibsSeaSteps(kind).values()].sort((a, b) => a - b);
      expect(steps).toEqual(Array.from({ length: SEA_STEPS[kind] }, (_, step) => step));
    }
  });
});

describe("the painted sea", () => {
  const colorOf = (step: number) =>
    [...gibsSeaSteps("seaTemperature")].find(([, each]) => each === step)![0];
  const pixel = (color: number, alpha = 255) => [color >> 16, (color >> 8) & 255, color & 255, alpha];

  it("has this map's colors, and nothing on land or in a color that is not known", () => {
    const rgba = Uint8Array.from([
      ...pixel(colorOf(100)),
      ...pixel(0, 0),
      ...pixel(0x010203),
      ...pixel(colorOf(100)),
    ]);
    const grid = paintSea("seaTemperature", { width: 4, height: 1, rgba });
    expect([...grid.steps]).toEqual([101, 0, 0, 101]);
    const [red, green, blue] = seaColor("seaTemperature", seaValue("seaTemperature", 100));
    expect([...rgba.subarray(0, 4)]).toEqual([red, green, blue, 255].map(Math.round));
    expect([...rgba.subarray(4, 12)]).toEqual(Array(8).fill(0));
    expect([...rgba.subarray(12)]).toEqual([...rgba.subarray(0, 4)]);
  });

  it("is kept as numbers at a quarter of a degree, in the same places", () => {
    const width = 3600;
    const height = 1800;
    const rgba = new Uint8Array(width * height * 4);
    // 10° to 20° E, 30° to 40° N.
    for (let y = 500; y < 600; y++) {
      for (let x = 1900; x < 2000; x++) rgba.set(pixel(colorOf(7)), (y * width + x) * 4);
    }
    const grid = paintSea("seaTemperature", { width, height, rgba });
    expect([grid.width, grid.height]).toEqual([1440, 720]);
    expect(stepAt(grid, { lonDeg: 10.2, latDeg: 39.8 })).toBe(7);
    expect(stepAt(grid, { lonDeg: 19.8, latDeg: 30.2 })).toBe(7);
    expect(stepAt(grid, { lonDeg: 9.7, latDeg: 35 })).toBeNull();
    expect(stepAt(grid, { lonDeg: 15, latDeg: 40.3 })).toBeNull();
  });
});
