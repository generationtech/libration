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
import { smoothGrid } from "./smoothGrid";

const field = (valueAt: (column: number, row: number) => number): NumberField => {
  const values = Int16Array.from({ length: 36 * 19 }, (_, i) => valueAt(i % 36, Math.floor(i / 36)));
  return { width: 36, height: 19, step: 0.5, values };
};

describe("evening out a field", () => {
  it("leaves one that is the same everywhere as it is, up to the poles", () => {
    const { values } = smoothGrid(field(() => 2026), 20, 1);
    expect(Math.min(...values)).toBeCloseTo(1013, 3);
    expect(Math.max(...values)).toBeCloseTo(1013, 3);
  });

  it("spreads a spike evenly, across 180° as well", () => {
    const { values } = smoothGrid(field((column, row) => (column === 0 && row === 9 ? 1000 : 0)), 10, 1);
    const at = (column: number, row: number) => values[row * 36 + column]!;
    expect(at(0, 9)).toBeGreaterThan(at(1, 9));
    expect(at(0, 9)).toBeLessThan(100);
    expect(at(35, 9)).toBeCloseTo(at(1, 9), 3);
    expect(at(0, 8)).toBeCloseTo(at(0, 10), 3);
    expect(at(5, 9)).toBe(0);
  });

  it("keeps every so many numbers, both poles among them", () => {
    const grid = smoothGrid(field((_, row) => row * 2), 0, 2);
    expect([grid.width, grid.height]).toEqual([18, 10]);
    expect(grid.values[0]).toBe(0);
    expect(grid.values[grid.values.length - 1]).toBe(18);
    expect(() => smoothGrid(field(() => 0), 0, 5)).toThrow(/thinned/);
  });
});
