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

import type { CountryBordersPresentation } from "../core/countryBordersPresentation";
import type { MapLine } from "../core/mapLine";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const COUNTRY_BORDERS_KIND = "countryBorders" as const;

export interface CountryBordersPayload {
  kind: typeof COUNTRY_BORDERS_KIND;
  agreed: readonly MapLine[];
  /** Also lines of control, and borders never fixed. */
  disputed: readonly MapLine[];
  presentation: CountryBordersPresentation;
  readability?: OverlayReadabilityHints;
}

export function isCountryBordersPayload(data: unknown): data is CountryBordersPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === COUNTRY_BORDERS_KIND
  );
}
