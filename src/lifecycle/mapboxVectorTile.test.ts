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
import { readTileFeatures, type TileProperties } from "./mapboxVectorTile";
import { vectorTile } from "./mapboxVectorTile.testkit";

function read(tile: Uint8Array, wanted: readonly string[]): TileProperties[] {
  const features: TileProperties[] = [];
  readTileFeatures(tile, wanted, (properties) => features.push(properties));
  return features;
}

describe("vector tiles", () => {
  it("reads the wanted properties of each feature, of every kind", () => {
    const tile = vectorTile([
      { name: "a", power: 12.5, type: 0, below: -3, id: 1 },
      { name: "b", power: 300, isDay: true, id: 2 },
    ]);
    expect(read(tile, ["name", "power", "type", "below", "isDay"])).toEqual([
      { name: "a", power: 12.5, type: 0, below: -3 },
      { name: "b", power: 300, isDay: true },
    ]);
  });

  it("refuses a tile that was cut off", () => {
    const tile = vectorTile([{ name: "a" }]);
    expect(() => read(tile.subarray(0, tile.length - 3), ["name"])).toThrow("ends too soon");
  });
});
