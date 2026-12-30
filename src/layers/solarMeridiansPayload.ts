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

import type { SolarMeridiansPresentation } from "../core/solarMeridiansPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const SOLAR_MERIDIANS_KIND = "solarMeridians" as const;

export interface SolarMeridiansPayload {
  kind: typeof SOLAR_MERIDIANS_KIND;
  /** From -180 to 180. */
  noonLonDeg: number;
  midnightLonDeg: number;
  presentation: SolarMeridiansPresentation;
  readability?: OverlayReadabilityHints;
}

export function isSolarMeridiansPayload(data: unknown): data is SolarMeridiansPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === SOLAR_MERIDIANS_KIND
  );
}
