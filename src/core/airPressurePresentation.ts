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

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_AIR_PRESSURE_COLOR_RGB = "#eaf1ff";

export type AirPressurePresentation = {
  color: string;
  strokeThickness: AstronomyPathThicknessId;
  /** The letters H and L in the middle of highs and lows. */
  showCenters: boolean;
  /** Numbers on the lines. */
  showValues: boolean;
};

export function normalizeAirPressurePresentation(raw: unknown): AirPressurePresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    color: normalizeAstronomyPathColorCss(o.color, DEFAULT_AIR_PRESSURE_COLOR_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showCenters: o.showCenters !== false,
    showValues: o.showValues !== false,
  };
}
