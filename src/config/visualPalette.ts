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
 * The colours of the instrument (ADR 0041). Every surface, line and word outside the map picture takes its colour from
 * here, so the top band, readouts, scene annotations and panels read as one object.
 *
 * Values are `r, g, b` triplets; {@link paletteRgba} turns one into a CSS colour at a given strength.
 */
export const VISUAL_PALETTE = {
  /** Surfaces, darkest first. */
  inkDeep: "6, 9, 16",
  ink: "9, 14, 24",
  inkRaised: "14, 21, 34",
  inkEdge: "24, 34, 52",
  /** Text and engraved lines. Warm, so it sits apart from the cool surfaces and the blue of the map. */
  ivory: "241, 235, 222",
  /** The present moment, the Sun, and whatever is selected. Used for nothing else. */
  brass: "222, 180, 106",
  brassDeep: "148, 112, 56",
  /** The Moon. */
  silver: "206, 216, 230",
} as const;

export type VisualPaletteTone = keyof typeof VISUAL_PALETTE;

export function paletteRgba(tone: VisualPaletteTone, alpha: number): string {
  return `rgba(${VISUAL_PALETTE[tone]}, ${alpha})`;
}

/** Opaque `#rrggbb` form, for consumers that append an alpha suffix or blend colours. */
export function paletteHex(tone: VisualPaletteTone): string {
  return `#${VISUAL_PALETTE[tone]
    .split(",")
    .map((c) => Number(c).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Text strengths: primary reads first, secondary supports it, tertiary is for units and captions. */
export const TEXT_STRENGTH = { primary: 0.96, secondary: 0.7, tertiary: 0.5 } as const;
