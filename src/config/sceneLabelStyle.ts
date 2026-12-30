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

/**
 * One type treatment for everything written on the map: warm white (or the feature's own colour) with a thin ink edge.
 * Sizes are for the 1920 px design width; the presentation scale enlarges the whole scene on bigger screens.
 */

import { paletteRgba } from "./visualPalette";

/** Place names: the most-read text on the map. */
export function placeNameSizePx(viewportWidthPx: number): number {
  return Math.min(15, Math.max(11, viewportWidthPx * 0.0078));
}

/** Names of moving or temporary things: craft, planets, events. */
export function featureLabelSizePx(viewportWidthPx: number): number {
  return Math.min(13.5, Math.max(10, viewportWidthPx * 0.007));
}

/**
 * The edge keeps text readable over bright land without the look of a sticker. `widthScale` is for layers that thicken
 * their strokes as the readability veil rises.
 */
export function sceneLabelEdge(
  sizePx: number,
  alpha: number,
  widthScale = 1,
): { color: string; widthPx: number; lineJoin: "round"; miterLimit: number } {
  return {
    color: paletteRgba("inkDeep", Math.min(1, alpha)),
    widthPx: Math.max(1.8, sizePx * 0.19) * widthScale,
    lineJoin: "round",
    miterLimit: 2,
  };
}
