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
/** Turns the numbers of the world, such as its temperatures, into a picture of it. */

import { airTemperatureColor } from "../core/airTemperature";
import { GAP, type NumberField } from "../core/numberField";
import type { Rgba } from "../core/precipitationColor";
import { waveHeightColor } from "../core/seaState";
import { encodeRgbaPng } from "./cloudsPng";

export type Shades = Readonly<{
  /** What is less or more has the color at the end. */
  from: number;
  to: number;
  /** How many colors are told apart for each 1 more. */
  perUnit: number;
  colorOf: (value: number) => Rgba;
}>;

export const AIR_TEMPERATURE_SHADES: Shades = {
  from: -60,
  to: 60,
  perUnit: 10,
  colorOf: airTemperatureColor,
};
export const WAVE_HEIGHT_SHADES: Shades = { from: 0, to: 15, perUnit: 50, colorOf: waveHeightColor };

/** How many numbers of the grid a pixel lies between. */
const CORNERS = 4;

/**
 * One pixel between each four numbers of the grid, so that the picture ends at the poles. It is clear
 * where there are only gaps, and partly so at their edge.
 */
export function paintField(field: NumberField, shades: Shades): Uint8Array {
  const { width, height, step, values } = field;
  const words = paintShades(shades);
  const last = words.length / CORNERS - 1;
  const rows = height - 1;
  const pixels = new Uint32Array(width * rows);
  const perStep = step * shades.perUnit;
  const first = -shades.from * shades.perUnit + 0.5;
  for (let row = 0; row < rows; row++) {
    const top = row * width;
    for (let column = 0; column < width; column++) {
      const right = column + 1 < width ? column + 1 : 0;
      const a = values[top + column]!;
      const b = values[top + right]!;
      const c = values[top + width + column]!;
      const d = values[top + width + right]!;
      // Each pixel is the mean of those of the four numbers around it that there are.
      const gaps = +(a === GAP) + +(b === GAP) + +(c === GAP) + +(d === GAP);
      const known = CORNERS - gaps;
      if (known === 0) continue;
      const shade = Math.floor(((a + b + c + d - gaps * GAP) / known) * perStep + first);
      const at = shade < 0 ? 0 : shade > last ? last : shade;
      pixels[top + column] = words[at * CORNERS + known - 1]!;
    }
  }
  const png = encodeRgbaPng(width, rows, new Uint8Array(pixels.buffer));
  if (png === null) throw new Error("the picture could not be made");
  return png;
}

/** As words of four bytes, in the order a picture has them: each color by how many of its corners there are. */
function paintShades({ from, to, perUnit, colorOf }: Shades): Uint32Array {
  const count = (to - from) * perUnit + 1;
  const bytes = new Uint8Array(count * CORNERS * 4);
  for (let i = 0; i < count; i++) {
    const [r, g, b] = colorOf(from + i / perUnit);
    for (let known = 1; known <= CORNERS; known++) {
      const color = [Math.round(r), Math.round(g), Math.round(b), Math.round((255 * known) / CORNERS)];
      bytes.set(color, (i * CORNERS + known - 1) * 4);
    }
  }
  return new Uint32Array(bytes.buffer);
}
