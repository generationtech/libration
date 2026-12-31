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
import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import { resolveVolcanoStatus, volcanoStatusCopy } from "./volcanoStatus";

const THEN = Date.UTC(2021, 8, 20);
const viewOf = (count: number, origin = "archive"): PreparedPointFeaturesView =>
  ({
    origin,
    features: Array.from({ length: count }, (_, i) => ({
      id: `${i}`,
      lonDeg: i,
      latDeg: 0,
      validTimeMs: THEN,
      properties: { volcanoId: `${i}`, name: `${i}`, endMs: null },
    })),
  }) as unknown as PreparedPointFeaturesView;
const copy = (...args: Parameters<typeof resolveVolcanoStatus>) =>
  volcanoStatusCopy(resolveVolcanoStatus(...args));

describe("what is said about volcanoes", () => {
  it("counts those erupting at the time shown, and says how sure that is", () => {
    expect(copy(viewOf(36), "shown", THEN)).toMatch(/^36 volcanoes listed .* approximate/);
    expect(copy(viewOf(1), "shown", THEN)).toMatch(/^1 volcano listed/);
    expect(copy(viewOf(36), "shown", THEN - 1)).toMatch(/no volcano as erupting/);
  });

  it("says why nothing is shown", () => {
    expect(copy(null, null, THEN)).toMatch(/^Loading/);
    expect(copy(null, "error", THEN)).toMatch(/could not be read/);
    expect(copy(null, "before", THEN)).toMatch(/1980/);
    expect(copy(null, "future", THEN)).toMatch(/not happened yet/);
  });

  it("does not pass a recorded list off as a live one", () => {
    expect(copy(viewOf(36, "fixture"), null, THEN)).toMatch(/not a live one/);
  });
});
