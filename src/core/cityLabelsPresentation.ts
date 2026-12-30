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

/** Appearance of the city labels overlay, as persisted on its scene layer. */

import { normalizeAstronomyPathColorCss } from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_CITY_LABELS_COLOR = "#f0e6d2";

export const CITY_LABELS_DENSITY_IDS = ["few", "normal", "many"] as const;
export type CityLabelsDensityId = (typeof CITY_LABELS_DENSITY_IDS)[number];

export const CITY_LABELS_SIZE_IDS = ["small", "medium", "large"] as const;
export type CityLabelsSizeId = (typeof CITY_LABELS_SIZE_IDS)[number];

export type CityLabelsPresentation = {
  color: string;
  density: CityLabelsDensityId;
  size: CityLabelsSizeId;
  capitalsOnly: boolean;
};

export function normalizeCityLabelsPresentation(raw: unknown): CityLabelsPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    color: normalizeAstronomyPathColorCss(o.color, DEFAULT_CITY_LABELS_COLOR),
    density: CITY_LABELS_DENSITY_IDS.find((id) => id === o.density) ?? "normal",
    size: CITY_LABELS_SIZE_IDS.find((id) => id === o.size) ?? "medium",
    capitalsOnly: o.capitalsOnly === true,
  };
}
