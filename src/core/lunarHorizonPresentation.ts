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

/** Appearance of the lunar horizon overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_LUNAR_HORIZON_STROKE_RGB = "#c5d4e8";

export type LunarHorizonPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  /** Tints where the Moon is up in a dark sky. */
  moonlitAreaVisible: boolean;
};

export function normalizeLunarHorizonPresentation(raw: unknown): LunarHorizonPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_LUNAR_HORIZON_STROKE_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    moonlitAreaVisible: typeof o.moonlitAreaVisible === "boolean" ? o.moonlitAreaVisible : true,
  };
}
