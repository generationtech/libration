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
import { precipitationColor } from "../core/precipitationColor";
import { readGibsPrecipitation } from "./gibsPrecipitationColorMap";
import { paintPrecipitation } from "./precipitationImage";

const DRY = [0, 0, 0, 0];
const LIGHT_RAIN = [0, 118, 78, 255];
const HEAVIEST_RAIN = [51, 0, 0, 255];
const LIGHT_SNOW = [177, 250, 238, 255];
const UNKNOWN = [1, 2, 3, 255];

const paint = (width: number, block: number, ...pixels: number[][]) =>
  paintPrecipitation(
    { width, height: pixels.length / width, rgba: Uint8Array.from(pixels.flat()) },
    block,
  );

describe("reading NASA's colours", () => {
  it("knows the ends of both ramps, and nothing else", () => {
    expect(readGibsPrecipitation(0, 118, 78)).toEqual({ kind: "rain", mmPerHour: expect.closeTo(0.103, 3) });
    expect(readGibsPrecipitation(51, 0, 0)).toEqual({ kind: "rain", mmPerHour: expect.closeTo(54.6, 0) });
    expect(readGibsPrecipitation(177, 250, 238)?.kind).toBe("snow");
    expect(readGibsPrecipitation(58, 3, 48)).toEqual({ kind: "snow", mmPerHour: expect.closeTo(54.6, 0) });
    expect(readGibsPrecipitation(1, 2, 3)).toBeUndefined();
  });
});

describe("painting rain and snow", () => {
  it("gives each pixel this map's colour, and leaves dry and unknown ones clear", () => {
    const { rgba } = paint(4, 1, DRY, HEAVIEST_RAIN, LIGHT_SNOW, UNKNOWN);
    expect([...rgba.slice(0, 4)]).toEqual(DRY);
    expect([...rgba.slice(4, 8)]).toEqual([255, 170, 90, 255]);
    const [red, green, blue, alpha01] = precipitationColor("snow", 0.103);
    expect([...rgba.slice(8, 12)]).toEqual([red, green, blue, alpha01 * 255].map(Math.round));
    expect([...rgba.slice(12)]).toEqual(DRY);
  });

  it("joins four into one, fainter the fewer of them are wet", () => {
    const all = paint(2, 2, LIGHT_RAIN, LIGHT_RAIN, LIGHT_RAIN, LIGHT_RAIN);
    const one = paint(2, 2, LIGHT_RAIN, DRY, DRY, DRY);
    expect([all.width, all.height, all.rgba.length]).toEqual([1, 1, 4]);
    expect([...one.rgba.slice(0, 3)]).toEqual([...all.rgba.slice(0, 3)]);
    expect(one.rgba[3]! / all.rgba[3]!).toBeCloseTo(0.25, 1);
  });

  it("calls it snow only where most of it is", () => {
    const violet = (image: { rgba: Uint8Array }) => image.rgba[0]! > image.rgba[1]!;
    expect(violet(paint(2, 2, LIGHT_SNOW, LIGHT_SNOW, LIGHT_RAIN, DRY))).toBe(true);
    expect(violet(paint(2, 2, LIGHT_SNOW, LIGHT_RAIN, LIGHT_RAIN, DRY))).toBe(false);
  });
});
