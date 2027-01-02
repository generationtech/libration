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
import { fieldValueAt, mixFields, thinField, type NumberField } from "./numberField";

/** Columns at 180° W, 90° W, 0°, 90° E; rows at 90° N, 0°, 90° S. */
const FIELD: NumberField = {
  width: 4,
  height: 3,
  step: 0.5,
  values: Int16Array.of(0, 0, 0, 0, 10, 20, 30, 40, -8, -8, -8, -8),
};

describe("fieldValueAt", () => {
  it("is the number of the grid on its points, and between them in proportion", () => {
    expect(fieldValueAt(FIELD, 0, 0)).toBe(15);
    expect(fieldValueAt(FIELD, -45, 0)).toBe(12.5);
    expect(fieldValueAt(FIELD, 0, 45)).toBe(7.5);
  });

  it("goes on past 180° and ends at the poles", () => {
    expect(fieldValueAt(FIELD, 135, 0)).toBe(12.5);
    expect(fieldValueAt(FIELD, 180, 0)).toBe(5);
    expect(fieldValueAt(FIELD, -180, 0)).toBe(5);
    expect(fieldValueAt(FIELD, 540, 0)).toBe(5);
    expect(fieldValueAt(FIELD, 12, 90)).toBe(0);
    expect(fieldValueAt(FIELD, 12, -90)).toBe(-4);
  });
});

describe("mixFields", () => {
  const later = { ...FIELD, values: FIELD.values.map((value) => value + 10) };

  it("is part of the way from one to the other", () => {
    expect([...mixFields(FIELD, later, 0.3).values]).toEqual([...FIELD.values].map((v) => v + 3));
    expect(mixFields(FIELD, later, 0)).toBe(FIELD);
    expect(mixFields(FIELD, later, 1)).toBe(later);
  });

  it("refuses fields that do not fit", () => {
    expect(() => mixFields(FIELD, { ...later, step: 1 }, 0.5)).toThrow();
  });
});

describe("thinField", () => {
  it("keeps the poles and every other number", () => {
    const thin = thinField(FIELD, 2);
    expect(thin).toMatchObject({ width: 2, height: 2, step: 0.5 });
    expect([...thin.values]).toEqual([0, 0, -8, -8]);
  });

  it("refuses steps that miss the South Pole", () => {
    expect(() => thinField(FIELD, 4)).toThrow();
  });
});
