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
import { fieldValueAt, GAP } from "../core/numberField";
import {
  decodePastField,
  PAST_WEATHER_FROM_MS,
  pastFieldUrl,
  pastHeightPart,
} from "./pastWeatherFields";

const WIDTH = 1440;
const HEIGHT = 721;
const CELSIUS = { step: 0.01, zeroInSource: 273.15, oneInSource: 1 };

/** Packed as it is, with no packing to speak of. */
function packed(valueAt: (row: number, column: number) => number, rows = HEIGHT): Uint8Array {
  const size = WIDTH * rows * 4;
  const bytes = new Uint8Array(16 + size);
  const view = new DataView(bytes.buffer);
  bytes.set([2, 1, 0b00100010, 4]);
  [size, size, bytes.length].forEach((word, i) => view.setUint32(4 + i * 4, word, true));
  for (let i = 0; i < WIDTH * rows; i++) {
    view.setFloat32(16 + i * 4, valueAt(Math.floor(i / WIDTH), i % WIDTH), true);
  }
  return bytes;
}

describe("a field of ERA5", () => {
  it("is asked for by its hour since 1900, in the way a page may", () => {
    expect(pastFieldUrl("2m_temperature", PAST_WEATHER_FROM_MS)).toBe(
      "https://storage.googleapis.com/storage/v1/b/gcp-public-data-arco-era5/o/" +
        "ar%2Ffull_37-1h-0p25deg-chunk-1.zarr-v3%2F2m_temperature%2F350616.0.0?alt=media",
    );
  });

  it("is in one file with all other heights when it is high up, which must be of the known kind", () => {
    expect(pastFieldUrl("u_component_of_wind", PAST_WEATHER_FROM_MS, 250)).toMatch(
      /u_component_of_wind%2F350616\.0\.0\.0\?alt=media$/,
    );
    expect(() => pastHeightPart(packed(() => 0, 1), 250)).toThrow("another kind");
  });

  it("starts at 180° west and is kept in the units of the map", () => {
    // Ten degrees at 0° east, and a hundredth less for each row down; 20 more in the western half.
    const field = decodePastField(
      packed((row, column) => 283.15 - row / 100 + (column >= WIDTH / 2 ? 20 : 0)),
      CELSIUS,
    );
    expect([field.width, field.height, field.values.length]).toEqual([1440, 721, 1440 * 721]);
    expect(fieldValueAt(field, 0, 90)).toBeCloseTo(10, 5);
    expect(fieldValueAt(field, 90, 0)).toBeCloseTo(6.4, 5);
    expect(fieldValueAt(field, -90, 0)).toBeCloseTo(26.4, 5);
    expect(field.values[0]).toBe(3000);
  });

  it("keeps its gaps where they are to be expected, as in the height of waves", () => {
    const field = decodePastField(
      packed((_, column) => (column === 0 ? NaN : 2.5)),
      { step: 0.01, zeroInSource: 0, oneInSource: 1, inGaps: GAP },
    );
    expect([...field.values.subarray(WIDTH / 2 - 1, WIDTH / 2 + 2)]).toEqual([250, GAP, 250]);
  });

  it("is refused when it has gaps or another size", () => {
    expect(() => decodePastField(packed(() => NaN), CELSIUS)).toThrow("gaps");
    expect(() => decodePastField(packed(() => 280, 10), CELSIUS)).toThrow("size");
  });
});
