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

import type { AirReading } from "../core/airQuality";
import type { AirQualityPresentation } from "../core/airQualityPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";

export const AIR_QUALITY_KIND = "airQuality" as const;

export interface AirQualityPayload {
  kind: typeof AIR_QUALITY_KIND;
  /** At the time shown, those to make room for first. */
  readings: readonly AirReading[];
  pinNames: DrawnPinNames;
  presentation: AirQualityPresentation;
}

export function isAirQualityPayload(data: unknown): data is AirQualityPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === AIR_QUALITY_KIND
  );
}
