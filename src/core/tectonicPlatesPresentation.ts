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

/** Appearance of the tectonic plates overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_TECTONIC_PLATES_PARTING_RGB = "#ff8a5c";
export const DEFAULT_TECTONIC_PLATES_MEETING_RGB = "#e3a6ff";

export type TectonicPlatesPresentation = {
  partingColor: string;
  meetingColor: string;
  strokeThickness: AstronomyPathThicknessId;
  showNames: boolean;
};

export function normalizeTectonicPlatesPresentation(raw: unknown): TectonicPlatesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    partingColor: normalizeAstronomyPathColorCss(
      o.partingColor,
      DEFAULT_TECTONIC_PLATES_PARTING_RGB,
    ),
    meetingColor: normalizeAstronomyPathColorCss(
      o.meetingColor,
      DEFAULT_TECTONIC_PLATES_MEETING_RGB,
    ),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    showNames: o.showNames !== false,
  };
}
