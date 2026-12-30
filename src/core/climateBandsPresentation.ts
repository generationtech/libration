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

/** Appearance of the climate bands overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_CLIMATE_BANDS_TROPICAL_RGB = "#ffb46a";
export const DEFAULT_CLIMATE_BANDS_POLAR_RGB = "#8cc4ff";

export type ClimateBandsPresentation = {
  tropicalColor: string;
  polarColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showNames: boolean;
  showTint: boolean;
};

export function normalizeClimateBandsPresentation(raw: unknown): ClimateBandsPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    tropicalColor: normalizeAstronomyPathColorCss(
      o.tropicalColor,
      DEFAULT_CLIMATE_BANDS_TROPICAL_RGB,
    ),
    polarColor: normalizeAstronomyPathColorCss(o.polarColor, DEFAULT_CLIMATE_BANDS_POLAR_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
    showTint: o.showTint !== false,
  };
}
