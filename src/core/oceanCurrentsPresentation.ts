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

/** Appearance of the ocean currents overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_OCEAN_CURRENTS_WARM_RGB = "#ff9478";
export const DEFAULT_OCEAN_CURRENTS_COLD_RGB = "#6fc8ff";

export type OceanCurrentsPresentation = {
  warmColor: string;
  coldColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showNames: boolean;
};

export function normalizeOceanCurrentsPresentation(raw: unknown): OceanCurrentsPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    warmColor: normalizeAstronomyPathColorCss(o.warmColor, DEFAULT_OCEAN_CURRENTS_WARM_RGB),
    coldColor: normalizeAstronomyPathColorCss(o.coldColor, DEFAULT_OCEAN_CURRENTS_COLD_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
  };
}
