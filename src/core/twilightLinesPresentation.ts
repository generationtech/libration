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

/** Appearance of the twilight lines, as persisted on their scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_TWILIGHT_LINES_RGB = "#ffd9a0";

export type TwilightLinesPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showNames: boolean;
  /** Of the gray line: where the Sun has set, or has not risen, and the sky is still light. */
  showTint: boolean;
};

export function normalizeTwilightLinesPresentation(raw: unknown): TwilightLinesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_TWILIGHT_LINES_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
    showTint: o.showTint === true,
  };
}
