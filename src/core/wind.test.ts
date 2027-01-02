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
import { windText } from "./wind";

const everywhere = (ms: number): NumberField => ({
  width: 4,
  height: 3,
  step: 0.01,
  values: new Int16Array(12).fill(Math.round(ms * 100)),
});
const windOf = (east: number, north: number) => ({ east: everywhere(east), north: everywhere(north) });

describe("the wind at a place", () => {
  it("is named by where it comes from", () => {
    const from = (east: number, north: number) => windText("wind", windOf(east, north), null, 10, 20);
    expect(from(0, -5)).toMatch(/from the north$/);
    expect(from(-5, 0)).toMatch(/from the east$/);
    expect(from(0, 5)).toMatch(/from the south$/);
    expect(from(5, 0)).toMatch(/from the west$/);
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
