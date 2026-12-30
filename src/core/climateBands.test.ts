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
import { climateBandsFor } from "./climateBands";
import { obliquityDeg, subsolarPoint } from "./subsolarPoint";

describe("climate bands", () => {
  const today = obliquityDeg(Date.UTC(2026, 0, 1));

  it("cover the world from pole to pole without a gap", () => {
    const { bands } = climateBandsFor(today);
    expect(bands[0]!.northDeg).toBe(90);
    expect(bands[bands.length - 1]!.southDeg).toBe(-90);
    bands.slice(1).forEach((band, i) => expect(band.northDeg).toBe(bands[i]!.southDeg));
  });

  it("name the parallels with their latitudes", () => {
    expect(climateBandsFor(today).parallels.map(({ name }) => name)).toEqual([
      "Arctic Circle 66°34′ N",
      "Tropic of Cancer 23°26′ N",
      "Equator",
      "Tropic of Capricorn 23°26′ S",
      "Antarctic Circle 66°34′ S",
    ]);
  });

  it("put the tropics where the Sun turns", () => {
    const { parallels } = climateBandsFor(today);
    expect(subsolarPoint(Date.UTC(2026, 5, 21, 8, 24)).latDeg).toBeCloseTo(parallels[1]!.latDeg, 3);
    expect(subsolarPoint(Date.UTC(2026, 11, 21, 20, 50)).latDeg).toBeCloseTo(parallels[3]!.latDeg, 3);
  });
});
