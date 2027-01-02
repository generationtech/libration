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

import type { Satellite, SatelliteOrbit, SatellitePlace } from "../core/satellites";
import type { SatellitesPresentation } from "../core/satellitesPresentation";
import type { ViewingArea } from "../core/viewingArea";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const SATELLITES_KIND = "satellites" as const;

export type DrawnSatellite = {
  readonly satellite: Satellite;
  readonly place: SatellitePlace;
  /** One of its own, or the clicked one. */
  readonly isMain: boolean;
  /** Where it stands above the horizon. Null when its area is not drawn. */
  readonly area: ViewingArea | null;
  /** The way over the ground of one orbit, as in {@link satellitePath}. It starts up to a step before the place. */
  readonly path: Float64Array | null;
};

export interface SatellitesPayload {
  kind: typeof SATELLITES_KIND;
  /** The ones that matter most come first. */
  satellites: readonly DrawnSatellite[];
  /** What else flies near the space stations, the ships docked there among it. */
  nearStations: readonly SatelliteOrbit[];
  pinNames: DrawnPinNames;
  presentation: SatellitesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isSatellitesPayload(data: unknown): data is SatellitesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === SATELLITES_KIND
  );
}
