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

/** Appearance of the lines of equal daylight, as persisted on their scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_DAY_LENGTH_LONG_RGB = "#ffc86a";
export const DEFAULT_DAY_LENGTH_SHORT_RGB = "#8cb4ff";

export type DayLengthPresentation = {
  longColor: string;
  shortColor: string;
  strokeThickness: AstronomyPathThicknessId;
  /** The hours on the lines, and what the parts without sunrise or sunset are. */
  showNames: boolean;
  showTint: boolean;
};

export function normalizeDayLengthPresentation(raw: unknown): DayLengthPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    longColor: normalizeAstronomyPathColorCss(o.longColor, DEFAULT_DAY_LENGTH_LONG_RGB),
    shortColor: normalizeAstronomyPathColorCss(o.shortColor, DEFAULT_DAY_LENGTH_SHORT_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
    showTint: o.showTint !== false,
  };
}
