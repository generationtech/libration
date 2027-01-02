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
import {
  ICE_EDGE_PERCENT,
  SEA_KINDS,
  SEA_STEPS,
  describeSea,
  seaColor,
  seaValue,
  type SeaGrid,
  type SeaKind,
} from "./seaInColor";
import { stepAt } from "./stepGrid";

const HERE = { lonDeg: -90, latDeg: 45 };
/** One step west of Greenwich and north of the equator, and none elsewhere. */
const gridOf = (kind: SeaKind, step: number): SeaGrid => ({
  kind,
  width: 2,
  height: 2,
  steps: Uint8Array.from([step + 1, 0, 0, 0]),
});
const textOf = (...grids: SeaGrid[]) => describeSea(grids, HERE);

describe("the colors of the sea", () => {
  it("get lighter with every degree of warmth", () => {
    const lightness = Array.from({ length: SEA_STEPS.seaTemperature }, (_, step) => {
      const [red, green, blue, alpha] = seaColor("seaTemperature", seaValue("seaTemperature", step));
      expect(alpha).toBe(1);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    });
    for (let i = 1; i < lightness.length; i++) {
      expect(lightness[i]!).toBeGreaterThanOrEqual(lightness[i - 1]!);
    }
  });

  it("are blue where colder, red where warmer, and clear where as usual", () => {
    const [coldRed, , coldBlue] = seaColor("seaTemperatureAnomaly", -3);
    const [warmRed, , warmBlue] = seaColor("seaTemperatureAnomaly", 3);
    expect(coldBlue).toBeGreaterThan(coldRed);
    expect(warmRed).toBeGreaterThan(warmBlue);
    expect(seaColor("seaTemperatureAnomaly", 0)[3]).toBe(0);
  });

  it("leave water with little ice clear", () => {
    expect(seaColor("seaIce", ICE_EDGE_PERCENT - 1)[3]).toBe(0);
    expect(seaColor("seaIce", ICE_EDGE_PERCENT)[3]).toBeGreaterThan(0.4);
    expect(seaColor("seaIce", 100)[3]).toBe(1);
  });

  it("fit a step in a byte beside none", () => {
    for (const kind of SEA_KINDS) expect(SEA_STEPS[kind] + 1).toBeLessThanOrEqual(256);
  });
});

describe("the sea at a place", () => {
  it("is found across the date line and at the poles, and is null on land", () => {
    const grid = gridOf("seaIce", 80);
    expect(stepAt(grid, HERE)).toBe(80);
    expect(stepAt(grid, { lonDeg: 270, latDeg: 90 })).toBe(80);
    expect(stepAt(grid, { lonDeg: 90, latDeg: 45 })).toBeNull();
    expect(stepAt(grid, { lonDeg: 180, latDeg: -90 })).toBeNull();
  });

  it("is told by the layers that are drawn", () => {
    expect(textOf()).toBeNull();
    expect(describeSea([gridOf("seaIce", 80)], { lonDeg: 90, latDeg: 45 })).toBeNull();
    expect(textOf(gridOf("seaTemperature", 183), gridOf("seaTemperatureAnomaly", 51))).toEqual({
      name: "Sea 27.4 °C (81 °F)",
      details: ["2.1 °C (3.8 °F) warmer than usual"],
    });
    expect(textOf(gridOf("seaIce", 80))).toEqual({
      name: "Sea",
      details: ["Ice covers 80% of the sea here"],
    });
  });

  it("does not claim more than the ends of the scales say", () => {
    expect(textOf(gridOf("seaTemperature", 0))?.name).toMatch(/below 0 °C/);
    expect(textOf(gridOf("seaTemperature", 214))?.name).toMatch(/32 °C \(90 °F\) or warmer/);
    expect(textOf(gridOf("seaTemperatureAnomaly", 0))?.details).toEqual([
      "At least 3.0 °C (5.4 °F) colder than usual",
    ]);
    expect(textOf(gridOf("seaTemperatureAnomaly", 30))?.details).toEqual(["About as warm as usual"]);
    expect(textOf(gridOf("seaIce", 5))).toBeNull();
  });
});
