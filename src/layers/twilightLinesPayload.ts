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

import type { TwilightLine } from "../core/twilightLines";
import type { TwilightLinesPresentation } from "../core/twilightLinesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const TWILIGHT_LINES_KIND = "twilightLines" as const;

export interface TwilightLinesPayload {
  kind: typeof TWILIGHT_LINES_KIND;
  /** From sunrise and sunset into the night. */
  lines: readonly TwilightLine[];
  pinNames: DrawnPinNames;
  presentation: TwilightLinesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isTwilightLinesPayload(data: unknown): data is TwilightLinesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === TWILIGHT_LINES_KIND
  );
}
