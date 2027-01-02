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

/** Turns the temperatures of the world into a picture of it. */

import { airTemperatureColor } from "../core/airTemperature";
import type { NumberField } from "../core/numberField";
import { encodeRgbaPng } from "./cloudsPng";

/** Colors are told apart by a tenth of a degree, between these. */
const COLDEST = -60;
const HOTTEST = 60;
const SHADES_PER_DEGREE = 10;

/** One pixel between each four numbers of the grid, so that the picture ends at the poles. */
export function paintAirTemperature(field: NumberField): Uint8Array {
  const { width, height, step, values } = field;
  const shades = paintShades();
  const last = shades.length - 1;
  const rows = height - 1;
  const pixels = new Uint32Array(width * rows);
  // Each pixel is the mean of the four numbers around it.
  const perSum = (step / 4) * SHADES_PER_DEGREE;
  const first = -COLDEST * SHADES_PER_DEGREE + 0.5;
  for (let row = 0; row < rows; row++) {
    const top = row * width;
    for (let column = 0; column < width; column++) {
      const right = column + 1 < width ? column + 1 : 0;
      const sum =
        values[top + column]! +
        values[top + right]! +
        values[top + width + column]! +
        values[top + width + right]!;
      const shade = Math.floor(sum * perSum + first);
      pixels[top + column] = shades[shade < 0 ? 0 : shade > last ? last : shade]!;
    }
  }
  const png = encodeRgbaPng(width, rows, new Uint8Array(pixels.buffer));
  if (png === null) throw new Error("the picture could not be made");
  return png;
}

/** As words of four bytes, in the order a picture has them. */
function paintShades(): Uint32Array {
  const bytes = new Uint8Array(((HOTTEST - COLDEST) * SHADES_PER_DEGREE + 1) * 4);
  for (let i = 0; i < bytes.length / 4; i++) {
    const [r, g, b] = airTemperatureColor(COLDEST + i / SHADES_PER_DEGREE);
    bytes.set([Math.round(r), Math.round(g), Math.round(b), 255], i * 4);
  }
  return new Uint32Array(bytes.buffer);
}
