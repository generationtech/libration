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

/** Appearance of the air quality overlay, as persisted on its scene layer. */

import { AIR_QUALITY_SCALES, type AirQualityScale } from "./airQuality";

export type AirQualityPresentation = {
  scale: AirQualityScale;
  /** Without the places where the air is good enough. */
  badOnly: boolean;
  /** The pollutant beside the number. */
  showCause: boolean;
};

export function normalizeAirQualityPresentation(raw: unknown): AirQualityPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    scale: AIR_QUALITY_SCALES.find((scale) => scale === o.scale) ?? "us",
    badOnly: o.badOnly === true,
    showCause: o.showCause === true,
  };
}
