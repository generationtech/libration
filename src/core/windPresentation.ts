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

export const WIND_DENSITY_IDS = ["few", "normal", "many"] as const;
export type WindDensityId = (typeof WIND_DENSITY_IDS)[number];

/** How the arrows of the wind look, near the ground or in the jet stream. */
export type WindPresentation = {
  density: WindDensityId;
  /** Arrows that run with the wind, and do not only point along it. */
  isMoving: boolean;
};

export function normalizeWindPresentation(raw: unknown): WindPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    density: WIND_DENSITY_IDS.find((id) => id === o.density) ?? "normal",
    isMoving: o.isMoving !== false,
  };
}
