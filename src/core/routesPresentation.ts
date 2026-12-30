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

/** Appearance of the routes overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_ROUTES_STROKE_RGB = "#ff9d76";

export type RoutesPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showLabels: boolean;
};

export function normalizeRoutesPresentation(raw: unknown): RoutesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_ROUTES_STROKE_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showLabels: o.showLabels !== false,
  };
}
