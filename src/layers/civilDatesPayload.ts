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

import type { CivilDatesPresentation } from "../core/civilDatesPresentation";
import type { TimeZoneMapLine } from "../core/timeZoneMap";
import type { MapOutline } from "../core/timeZoneMapOutline";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const CIVIL_DATES_KIND = "civilDates" as const;

export interface CivilDatesPayload {
  kind: typeof CIVIL_DATES_KIND;
  dateLine: readonly TimeZoneMapLine[];
  /** Where the clock is at midnight. */
  midnight: readonly TimeZoneMapLine[];
  /** Around every other date. Empty without the tint. */
  tinted: readonly MapOutline[];
  /** The date of each area of the lines, by index; "" where no clock is kept. Empty without names. */
  dateNames: readonly string[];
  /** `null` when another layer shows it. */
  credit: string | null;
  presentation: CivilDatesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isCivilDatesPayload(data: unknown): data is CivilDatesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === CIVIL_DATES_KIND
  );
}
