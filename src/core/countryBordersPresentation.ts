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

/** Appearance of the country borders overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_COUNTRY_BORDERS_STROKE_RGB = "#ffe9b0";

export type CountryBordersPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
};

export function normalizeCountryBordersPresentation(raw: unknown): CountryBordersPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_COUNTRY_BORDERS_STROKE_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
  };
}
