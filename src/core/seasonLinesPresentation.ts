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

/** Appearance of the lines of the solstices and equinoxes, as persisted on their scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_SEASON_LINES_JUNE_RGB = "#ffb46a";
export const DEFAULT_SEASON_LINES_DECEMBER_RGB = "#8cc4ff";

export type SeasonLinesPresentation = {
  juneColor: string;
  decemberColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showNames: boolean;
};

export function normalizeSeasonLinesPresentation(raw: unknown): SeasonLinesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    juneColor: normalizeAstronomyPathColorCss(o.juneColor, DEFAULT_SEASON_LINES_JUNE_RGB),
    decemberColor: normalizeAstronomyPathColorCss(o.decemberColor, DEFAULT_SEASON_LINES_DECEMBER_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
  };
}
