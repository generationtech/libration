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
import type { LiveAircraft } from "../core/liveAircraft";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const LIVE_AIRCRAFT_KIND = "liveAircraft" as const;

export interface LiveAircraftPayload {
  kind: typeof LIVE_AIRCRAFT_KIND;
  aircraft: readonly LiveAircraft[];
  /** Longitude and latitude of each, one after the other. A new one whenever they have moved. */
  lonLat: Float64Array;
  credit: string;
  creditRow: number;
  pinNames: DrawnPinNames;
  presentation: object;
  readability?: OverlayReadabilityHints;
}

export function isLiveAircraftPayload(data: unknown): data is LiveAircraftPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === LIVE_AIRCRAFT_KIND
  );
}
