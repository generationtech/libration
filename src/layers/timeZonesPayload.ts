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

import type { TimeZoneMapLine } from "../core/timeZoneMap";
import type { TimeZonesPresentation } from "../core/timeZonesPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const TIME_ZONES_KIND = "timeZones" as const;

/** Text for a place on the map, and how far the nearest edge of what it is about is. */
export type MapAreaLabel = {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly radiusDeg: number;
  readonly text: string;
  readonly atSea: boolean;
};

export interface TimeZonesPayload {
  kind: typeof TIME_ZONES_KIND;
  /** Between two zones on land. */
  borders: readonly TimeZoneMapLine[];
  /** Between two clocks where one or both are at sea: coasts, and the edges of the bands of longitude. */
  seaEdges: readonly TimeZoneMapLine[];
  /** Most important first. */
  labels: readonly MapAreaLabel[];
  credit: string;
  presentation: TimeZonesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isTimeZonesPayload(data: unknown): data is TimeZonesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === TIME_ZONES_KIND
  );
}
