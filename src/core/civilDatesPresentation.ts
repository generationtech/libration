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

/** Appearance of the dates overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_CIVIL_DATES_STROKE_RGB = "#d3bdf5";

export type CivilDatesPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  /** The date on each side of a line. */
  showNames: boolean;
  /** Color over every other date. */
  showTint: boolean;
};

export function normalizeCivilDatesPresentation(raw: unknown): CivilDatesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_CIVIL_DATES_STROKE_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
    showTint: o.showTint !== false,
  };
}
