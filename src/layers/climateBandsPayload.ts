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

import type { ClimateBands } from "../core/climateBands";
import type { ClimateBandsPresentation } from "../core/climateBandsPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const CLIMATE_BANDS_KIND = "climateBands" as const;

export interface ClimateBandsPayload extends ClimateBands {
  kind: typeof CLIMATE_BANDS_KIND;
  presentation: ClimateBandsPresentation;
  readability?: OverlayReadabilityHints;
}

export function isClimateBandsPayload(data: unknown): data is ClimateBandsPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === CLIMATE_BANDS_KIND
  );
}
