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

import type { SeasonLine } from "../core/seasonLines";
import type { SeasonLinesPresentation } from "../core/seasonLinesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const SEASON_LINES_KIND = "seasonLines" as const;

export interface SeasonLinesPayload {
  kind: typeof SEASON_LINES_KIND;
  lines: readonly SeasonLine[];
  pinNames: DrawnPinNames;
  presentation: SeasonLinesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isSeasonLinesPayload(data: unknown): data is SeasonLinesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === SEASON_LINES_KIND
  );
}
