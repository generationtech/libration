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

import type { DayLengths } from "../core/dayLength";
import type { DayLengthPresentation } from "../core/dayLengthPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const DAY_LENGTH_KIND = "dayLength" as const;

export interface DayLengthPayload extends DayLengths {
  kind: typeof DAY_LENGTH_KIND;
  pinNames: DrawnPinNames;
  presentation: DayLengthPresentation;
  readability?: OverlayReadabilityHints;
}

export function isDayLengthPayload(data: unknown): data is DayLengthPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === DAY_LENGTH_KIND
  );
}
