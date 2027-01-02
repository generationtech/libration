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

import type { NumberField } from "../core/numberField";
import type { WindField, WindKind } from "../core/wind";
import type { WindPresentation } from "../core/windPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

/** The wind near the ground, or the jet stream. */
export interface WindPayload {
  kind: WindKind;
  wind: WindField;
  /** The strongest wind of the last few hours, where it is known. For a click on the map. */
  gust: NumberField | null;
  /** A clock for the movement alone; null when nothing is to move. */
  motionMs: number | null;
  presentation: WindPresentation;
  readability?: OverlayReadabilityHints;
}

export function isWindPayload(data: unknown): data is WindPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    "wind" in data &&
    ((data as { kind?: unknown }).kind === "wind" ||
      (data as { kind?: unknown }).kind === "jetStream")
  );
}
