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
import { airTemperatureColor } from "../core/airTemperature";
import { GAP } from "../core/numberField";
import { waveHeightColor } from "../core/seaState";
import { decodeCloudsPngRgba } from "./cloudsPng";
import { AIR_TEMPERATURE_SHADES, paintField, WAVE_HEIGHT_SHADES, type Shades } from "./fieldImage";

describe("paintField", () => {
  const pixels = (values: readonly number[], shades: Shades = AIR_TEMPERATURE_SHADES) =>
    decodeCloudsPngRgba(
      paintField({ width: 2, height: values.length / 2, step: 0.01, values: Int16Array.from(values) }, shades),
    )!;
  const color = (celsius: number) => airTemperatureColor(celsius).slice(0, 3).map(Math.round);

  it("has a pixel between each four numbers, in the color of their mean", () => {
    const { width, height, rgba } = pixels([0, 1000, 2000, 3000, -4000, -2000]);
    expect([width, height]).toEqual([2, 2]);
    expect([...rgba.subarray(0, 4)]).toEqual([...color(15), 255]);
    // The last column joins the first one.
    expect([...rgba.subarray(4, 8)]).toEqual([...color(15), 255]);
    expect([...rgba.subarray(8, 12)]).toEqual([...color(-2.5), 255]);
  });

  it("keeps to its colors when it is colder or hotter than any of them", () => {
    const { rgba } = pixels([-9000, -9000, -9000, -9000, 32_000, 32_000]);
    expect([...rgba.subarray(0, 3)]).toEqual(color(-60));
    expect([...rgba.subarray(8, 11)]).toEqual(color(60));
  });

  it("is clear where there are only gaps, and partly so next to them", () => {
    const { rgba } = pixels([GAP, GAP, GAP, GAP, 300, 500, 300, 500], WAVE_HEIGHT_SHADES);
    const waves = waveHeightColor(4).slice(0, 3).map(Math.round);
    expect(rgba[3]).toBe(0);
    expect([...rgba.subarray(8, 12)]).toEqual([...waves, 128]);
    expect([...rgba.subarray(16, 20)]).toEqual([...waves, 255]);
  });
});
