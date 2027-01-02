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
/** Appearance of the volcanoes overlay, as persisted on its scene layer. */

import { normalizeAstronomyPathColorCss } from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_VOLCANOES_COLOR_RGB = "#ff6a3d";

export type VolcanoesPresentation = {
  color: string;
  showLabels: boolean;
  /** Also those that do not erupt at the time shown. */
  showResting: boolean;
};

export function normalizeVolcanoesPresentation(raw: unknown): VolcanoesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    color: normalizeAstronomyPathColorCss(o.color, DEFAULT_VOLCANOES_COLOR_RGB),
    showLabels: o.showLabels !== false,
    showResting: o.showResting === true,
  };
}
