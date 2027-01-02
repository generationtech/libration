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

import { expect, it } from "vitest";
import { createMapLine } from "../core/mapLine";
import { buffersOf } from "./weatherMaps";

const field = { width: 2, height: 2, step: 1, values: new Int16Array(4) };

it("hands on all the memory of a map, of the picture or of the lines", () => {
  const png = new Uint8Array(3);
  expect(buffersOf({ kind: "airTemperature", png, field, runMs: 0 })).toEqual([
    field.values.buffer,
    png.buffer,
  ]);
  const lines = [0, 10].map((latDeg) => createMapLine(Float32Array.of(0, latDeg, 20, latDeg + 5)));
  const isobars = [{ hPa: 1000, lines }];
  const buffers = buffersOf({ kind: "airPressure", isobars, centers: [], field, runMs: 0 });
  expect(buffers[0]).toBe(field.values.buffer);
  const held = lines.flatMap(({ lonLat }) => lonLat.map(({ buffer }) => buffer));
  expect(new Set(buffers.slice(1))).toEqual(new Set(held));
  expect(new Set(buffers).size).toBe(buffers.length);
});
