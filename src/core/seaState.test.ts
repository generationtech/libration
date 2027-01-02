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
import { GAP, type NumberField } from "./numberField";
import { seaCurrentText, waveFlowOf, waveHeightColor, WAVE_HEIGHT_STOPS, wavesText } from "./seaState";

const everywhere = (value: number, step = 0.01): NumberField => ({
  width: 4,
  height: 3,
  step,
  values: new Int16Array(12).fill(value === GAP ? GAP : Math.round(value / step)),
});

describe("the color of waves", () => {
  it("is that of its height, between the two next to it, and stays at the ends", () => {
    expect(waveHeightColor(2)).toEqual([36, 150, 160, 1]);
    expect(waveHeightColor(0.5)).toEqual([19, 68, 112, 1]);
    expect(waveHeightColor(25)).toEqual(WAVE_HEIGHT_STOPS[WAVE_HEIGHT_STOPS.length - 1]![1]);
  });
});

describe("the waves at a place", () => {
  const text = (height: number, from: number, period: number | null) => {
    const waves = {
      height: everywhere(height),
      period: period === null ? null : everywhere(period),
    };
    return wavesText(waves, waveFlowOf(waves.height, everywhere(from, 0.1)), 10, 20);
  };

  it("are told with their height, where they come from, and how far apart they are", () => {
    expect(text(3.2, 225, 11.2)).toBe("Waves 3.2 m (10 ft) high from the southwest, 11 s apart");
    expect(text(3.2, 0, null)).toBe("Waves 3.2 m (10 ft) high from the north");
    expect(text(0.05, 0, 3)).toBe("Almost no waves");
  });

  it("are not told where there are none, as on land", () => {
    expect(text(GAP, 90, 5)).toBeNull();
    expect(text(2, 90, GAP)).toBe("Waves 2.0 m (7 ft) high from the east");
  });

  it("run away from where they come from, and are still where there are none", () => {
    const { east, north } = waveFlowOf(everywhere(2), everywhere(270, 0.1));
    expect(east.values[0]! * east.step).toBeCloseTo(2);
    expect(north.values[0]! * north.step).toBeCloseTo(0);
    const gaps = waveFlowOf(everywhere(GAP), everywhere(270, 0.1));
    expect([...gaps.east.values, ...gaps.north.values].every((value) => value === 0)).toBe(true);
  });
});

describe("the sea current at a place", () => {
  const text = (east: number, north: number) =>
    seaCurrentText({ east: everywhere(east), north: everywhere(north) }, 0, 0);

  it("is named by where it flows to", () => {
    expect(text(0, 1.5)).toBe("Sea current 5.4 km/h (3.4 mph) toward the north");
    expect(text(-0.5, 0)).toBe("Sea current 1.8 km/h (1.1 mph) toward the west");
  });

  it("has no direction when there is almost none, and is not told on land", () => {
    expect(text(0.02, 0.01)).toBe("Sea current: almost none");
    expect(text(0, 0)).toBeNull();
  });
});
