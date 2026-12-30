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
import { cutTile } from "./cutTile";

/** 4×2 pixels, one channel: row 0 is 0…3, row 1 is 4…7. */
const world = { pixels: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]), width: 4, height: 2, channels: 1 };

describe("cutTile", () => {
  it("cuts a plain tile", () => {
    expect([...cutTile(world, 1, 0, 2, 0).pixels]).toEqual([2, 3, 6, 7]);
  });

  it("takes its side margins from around the date line and stops at the poles", () => {
    const tile = cutTile(world, 0, 0, 2, 1);
    expect(tile).toMatchObject({ width: 4, height: 2 });
    expect([...tile.pixels]).toEqual([3, 0, 1, 2, 7, 4, 5, 6]);
  });
});
