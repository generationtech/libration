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
import type { NumberField } from "./numberField";
import { WIND_KINDS, WIND_STEPS, windAt, windText } from "./wind";

const everywhere = (ms: number): NumberField => ({
  width: 4,
  height: 3,
  step: 0.01,
  values: new Int16Array(12).fill(Math.round(ms * 100)),
});
const windOf = (east: number, north: number) => ({ east: everywhere(east), north: everywhere(north) });

describe("the wind at a place", () => {
  it("comes from where it does not blow to", () => {
    const from = (east: number, north: number) => windAt(windOf(east, north), 10, 20).fromDeg;
    expect(Math.abs(from(0, -5))).toBeCloseTo(0);
    expect(from(-5, 0)).toBeCloseTo(90);
    expect(Math.abs(from(0, 5))).toBeCloseTo(180);
    expect(from(5, 0)).toBeCloseTo(-90);
    expect(windAt(windOf(3, 4), 10, 20).speedMs).toBeCloseTo(5);
  });

  it("is told with its speed, and with its gusts where they are stronger", () => {
    const text = (gust: number | null) =>
      windText("wind", windOf(6, -8), gust === null ? null : everywhere(gust), 0, 0);
    expect(text(null)).toBe("Wind 36 km/h (22 mph) from the northwest");
    expect(text(20)).toBe("Wind 36 km/h (22 mph) from the northwest, gusts of 72 km/h (45 mph)");
    expect(text(9)).toBe(text(null));
  });

  it("has no direction when there is almost none", () => {
    expect(windText("wind", windOf(0.2, 0.1), null, 0, 0)).toBe("Wind: almost none");
    expect(windText("jetStream", windOf(0, 0), null, 0, 0)).toBe("Wind 10 km up: almost none");
  });
});

it("has colors for ever stronger wind, and those of the jet stream start where it does", () => {
  for (const kind of WIND_KINDS) {
    const speeds = WIND_STEPS[kind].map(({ fromMs }) => fromMs);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
  }
  expect(WIND_STEPS.jetStream[0]!.fromMs * 3.6).toBeCloseTo(110);
});
