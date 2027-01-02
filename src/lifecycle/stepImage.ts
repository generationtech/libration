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
/** Turns a picture with one color for each step into one in other colors, and into numbers. */

import type { Rgba } from "../core/precipitationColor";
import type { StepGrid } from "../core/stepGrid";
import type { RgbaImage } from "./precipitationImage";

/** A quarter of a degree, fine enough to tell what is at a clicked place. */
const GRID_WIDTH = 1440;
const GRID_HEIGHT = 720;

/** The step of each color of a source, by its red, green, and blue as one number. */
export type StepOfColor = ReadonlyMap<number, number>;

/**
 * Recolors `source` in place, as a detailed picture takes 26 MB. What is clear or in a color that
 * is not known becomes clear.
 */
export function paintSteps<Kind extends string>(
  kind: Kind,
  source: RgbaImage,
  stepOfColor: StepOfColor,
  colors: readonly Rgba[],
): StepGrid<Kind> {
  const { width, height, rgba } = source;
  const painted = bytesOf(colors);
  const steps = new Uint8Array(width * height);
  let lastColor = -1;
  let lastStep = 0;
  for (let i = 0, at = 0; i < steps.length; i++, at += 4) {
    let step = 0;
    if (rgba[at + 3] !== 0) {
      const color = (rgba[at]! << 16) | (rgba[at + 1]! << 8) | rgba[at + 2]!;
      if (color !== lastColor) {
        lastColor = color;
        lastStep = (stepOfColor.get(color) ?? -1) + 1;
      }
      step = lastStep;
    }
    steps[i] = step;
    const from = step * 4;
    rgba[at] = painted[from]!;
    rgba[at + 1] = painted[from + 1]!;
    rgba[at + 2] = painted[from + 2]!;
    rgba[at + 3] = painted[from + 3]!;
  }
  return { kind, ...thinned(steps, width, height) };
}

/** The color of each step, after a clear one for none. */
function bytesOf(colors: readonly Rgba[]): Uint8Array {
  const bytes = new Uint8Array((colors.length + 1) * 4);
  colors.forEach(([red, green, blue, alpha01], step) => {
    bytes.set([red, green, blue, alpha01 * 255].map(Math.round), (step + 1) * 4);
  });
  return bytes;
}

function thinned(
  steps: Uint8Array,
  width: number,
  height: number,
): Pick<StepGrid, "width" | "height" | "steps"> {
  if (width <= GRID_WIDTH) return { width, height, steps };
  const kept = new Uint8Array(GRID_WIDTH * GRID_HEIGHT);
  for (let y = 0; y < GRID_HEIGHT; y++) {
    const row = Math.floor(((y + 0.5) * height) / GRID_HEIGHT) * width;
    for (let x = 0; x < GRID_WIDTH; x++) {
      kept[y * GRID_WIDTH + x] = steps[row + Math.floor(((x + 0.5) * width) / GRID_WIDTH)]!;
    }
  }
  return { width: GRID_WIDTH, height: GRID_HEIGHT, steps: kept };
}
