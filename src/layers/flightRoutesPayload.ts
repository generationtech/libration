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

import type { FlightRoutesPresentation } from "../core/flightRoutesPresentation";
import type { MapPlace } from "../core/earthMap";
import type { MapLine } from "../core/mapLine";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const FLIGHT_ROUTES_KIND = "flightRoutes" as const;

export interface FlightRoutesPayload {
  kind: typeof FLIGHT_ROUTES_KIND;
  routes: readonly MapLine[];
  /** Best connected first. Empty when names are off. */
  cities: readonly MapPlace[];
  /** Kept clear. */
  pinNames: DrawnPinNames;
  credit: string;
  /** From the bottom, when other maps have credits too. */
  creditRow: number;
  presentation: FlightRoutesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isFlightRoutesPayload(data: unknown): data is FlightRoutesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === FLIGHT_ROUTES_KIND
  );
}
