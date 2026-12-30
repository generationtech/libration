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

/** Appearance of the time zones overlay, as persisted on its scene layer. */

import {
  type AstronomyPathThicknessId,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_TIME_ZONES_STROKE_RGB = "#f5efdf";

/** What is written in each zone. */
export const TIME_ZONE_LABEL_IDS = ["offset", "time", "none"] as const;
export type TimeZoneLabelId = (typeof TIME_ZONE_LABEL_IDS)[number];

export type TimeZonesPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  labels: TimeZoneLabelId;
};

export function normalizeTimeZonesPresentation(raw: unknown): TimeZonesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_TIME_ZONES_STROKE_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    labels: TIME_ZONE_LABEL_IDS.find((id) => id === o.labels) ?? "offset",
  };
}
