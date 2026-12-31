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
import { brightSea, shrink } from "./prepareBrightSeaMap.ts";

const pixels = (...colors: readonly (readonly number[])[]): Uint8Array =>
  new Uint8Array(colors.flatMap((color) => [...color, 255]));

describe("the map with a bright sea", () => {
  it("turns the dark sea light blue and leaves land the color of land", () => {
    const { data } = brightSea({ width: 2, height: 1, data: pixels([2, 5, 20], [120, 100, 60]) });
    const [seaRed, , seaBlue] = data;
    const [landRed, landGreen, landBlue] = data.subarray(4);

    expect(seaBlue).toBeGreaterThan(150);
    expect(seaBlue).toBeGreaterThan(seaRed! * 2);
    expect(landRed).toBeGreaterThan(landGreen!);
    expect(landGreen).toBeGreaterThan(landBlue!);
  });

  it("averages whole blocks for the thumbnail", () => {
    const image = { width: 4, height: 2, data: new Uint8Array(32).map((_, i) => (i % 16 < 8 ? 100 : 200)) };
    const small = shrink(image, 2);

    expect([small.width, small.height]).toEqual([2, 1]);
    expect([...small.data]).toEqual([100, 100, 100, 100, 200, 200, 200, 200]);
    expect(() => shrink(image, 3)).toThrow("does not divide");
  });
});
