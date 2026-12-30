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

/** Appearance of the opposite points overlay, as persisted on its scene layer. */

import { normalizeAstronomyPathColorCss } from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_OPPOSITES_COLOR_RGB = "#b9a5ff";

export type OppositesPresentation = {
  color: string;
  showLabels: boolean;
};

export function normalizeOppositesPresentation(raw: unknown): OppositesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    color: normalizeAstronomyPathColorCss(o.color, DEFAULT_OPPOSITES_COLOR_RGB),
    showLabels: o.showLabels !== false,
  };
}
