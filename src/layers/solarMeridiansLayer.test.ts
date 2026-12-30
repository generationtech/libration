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
import { createTimeContext } from "../core/time";
import { createSolarMeridiansLayer } from "./solarMeridiansLayer";
import { isSolarMeridiansPayload } from "./solarMeridiansPayload";

function meridiansAt(iso: string): [noon: number, midnight: number] {
  const { data } = createSolarMeridiansLayer().getState(
    createTimeContext(Date.parse(iso), 0, false),
  );
  if (!isSolarMeridiansPayload(data)) {
    throw new Error("no meridians");
  }
  return [data.noonLonDeg, data.midnightLonDeg];
}

describe("solar noon and midnight layer", () => {
  it("has noon at Greenwich at noon UTC, off by the equation of time", () => {
    // Early in November the Sun is 16 minutes fast, in the middle of February 14 slow: 4 minutes a degree.
    expect(meridiansAt("2026-11-03T12:00:00Z")[0]).toBeCloseTo(-4.1, 0);
    expect(meridiansAt("2026-02-11T12:00:00Z")[0]).toBeCloseTo(3.55, 0);
  });

  it("goes 15° west an hour, with midnight always opposite and within ±180°", () => {
    const [noon] = meridiansAt("2026-07-15T06:00:00Z");
    expect(meridiansAt("2026-07-15T07:00:00Z")[0]).toBeCloseTo(noon - 15, 1);
    for (let hour = 0; hour < 24; hour++) {
      const [at, opposite] = meridiansAt(`2026-07-15T${String(hour).padStart(2, "0")}:00:00Z`);
      expect(Math.abs(at - opposite)).toBeCloseTo(180, 9);
      expect(Math.abs(opposite)).toBeLessThanOrEqual(180);
    }
  });
});
