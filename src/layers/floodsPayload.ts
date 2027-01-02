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

import type { Flood } from "../core/floods";
import type { FloodsPresentation } from "../core/floodsPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const FLOODS_KIND = "floods" as const;

export interface FloodsPayload {
  kind: typeof FLOODS_KIND;
  /** Those that go on at the time shown and are to be drawn, those that hit the most people first. */
  floods: readonly Flood[];
  pinNames: DrawnPinNames;
  presentation: FloodsPresentation;
  readability?: OverlayReadabilityHints;
}

export function isFloodsPayload(data: unknown): data is FloodsPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === FLOODS_KIND
  );
}
