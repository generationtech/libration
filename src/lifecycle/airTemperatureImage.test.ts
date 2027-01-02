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
import { paintAirTemperature } from "./airTemperatureImage";
import { decodeCloudsPngRgba } from "./cloudsPng";

describe("paintAirTemperature", () => {
  const pixels = (values: readonly number[]) =>
    decodeCloudsPngRgba(
      paintAirTemperature({ width: 2, height: 3, step: 0.01, values: Int16Array.from(values) }),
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
});
