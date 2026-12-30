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

import type { MapPlace } from "../core/earthMap";
import type { MapLine } from "../core/mapLine";
import type { ShippingLanesPresentation } from "../core/shippingLanesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const SHIPPING_LANES_KIND = "shippingLanes" as const;

export type ShippingLaneLines = {
  /** By how many of the listed trades go along it, not by ships. */
  readonly rank: "main" | "middle" | "small";
  readonly lines: readonly MapLine[];
};

export interface ShippingLanesPayload {
  kind: typeof SHIPPING_LANES_KIND;
  lanes: readonly ShippingLaneLines[];
  /** Straits, canals, and capes first, then ports. Empty when names are off. */
  places: readonly MapPlace[];
  /** Kept clear. */
  pinNames: DrawnPinNames;
  presentation: ShippingLanesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isShippingLanesPayload(data: unknown): data is ShippingLanesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === SHIPPING_LANES_KIND
  );
}
