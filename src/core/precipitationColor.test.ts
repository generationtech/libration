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
import { PRECIPITATION_STOPS, precipitationColor } from "./precipitationColor";

describe("the colours of rain and snow", () => {
  it("meet every stop, and hold the ends beyond them", () => {
    for (const kind of ["rain", "snow"] as const) {
      for (const [rate, color] of PRECIPITATION_STOPS[kind]) {
        precipitationColor(kind, rate).forEach((part, i) => expect(part).toBeCloseTo(color[i]!, 6));
      }
    }
    expect(precipitationColor("rain", 0.01)).toEqual(precipitationColor("rain", 0.1));
    expect(precipitationColor("snow", 500)).toEqual([255, 255, 255, 1]);
  });

  it("never grow fainter as it falls harder", () => {
    for (const kind of ["rain", "snow"] as const) {
      const alphas = Array.from({ length: 60 }, (_, i) => precipitationColor(kind, 0.1 * 1.12 ** i)[3]);
      expect([...alphas].sort((a, b) => a - b)).toEqual(alphas);
    }
  });
});
