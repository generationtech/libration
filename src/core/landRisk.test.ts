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
import { colorMapStartMs } from "./colorMaps";
import {
  LAND_RISK_KINDS,
  LAND_RISK_STEPS,
  describeLandRisk,
  type LandRiskGrid,
  type LandRiskKind,
} from "./landRisk";

const gridOf = (kind: LandRiskKind, step: number | null): LandRiskGrid => ({
  kind,
  width: 1,
  height: 1,
  steps: Uint8Array.of(step === null ? 0 : step + 1),
});

describe("the colors of fire danger and drought", () => {
  it("get darker and no less solid from class to class", () => {
    for (const kind of LAND_RISK_KINDS) {
      const steps = LAND_RISK_STEPS[kind].map(({ color: [red, green, blue, alpha] }) => ({
        lightness: 0.2126 * red + 0.7152 * green + 0.0722 * blue,
        alpha,
      }));
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i]!.lightness).toBeLessThan(steps[i - 1]!.lightness);
        expect(steps[i]!.alpha).toBeGreaterThanOrEqual(steps[i - 1]!.alpha);
      }
    }
  });

  it("leave low fire danger clear, as most land has it on most days", () => {
    expect(LAND_RISK_STEPS.fireDanger[0]!.color[3]).toBe(0);
  });
});

describe("dry land at a place", () => {
  const here = { lonDeg: 20, latDeg: -15 };

  it("is told by each layer that says something", () => {
    expect(describeLandRisk([gridOf("drought", 1), gridOf("fireDanger", 0)], here)).toEqual([
      "Medium risk that drought harms crops",
      "Low fire danger",
    ]);
    expect(describeLandRisk([gridOf("drought", null)], here)).toEqual([]);
    expect(describeLandRisk([], here)).toEqual([]);
  });
});

describe("the map an instant belongs to", () => {
  const startOf = (kind: LandRiskKind, month: number, day: number) =>
    new Date(colorMapStartMs(kind, Date.UTC(2024, month, day, 23))).toISOString().slice(0, 10);

  it("is that of its day for fire danger", () => {
    expect(startOf("fireDanger", 6, 25)).toBe("2024-07-25");
  });

  it("is that of the 1st, 11th, or 21st for drought", () => {
    expect(startOf("drought", 1, 10)).toBe("2024-02-01");
    expect(startOf("drought", 1, 11)).toBe("2024-02-11");
    expect(startOf("drought", 1, 29)).toBe("2024-02-21");
    expect(startOf("drought", 6, 31)).toBe("2024-07-21");
  });
});
