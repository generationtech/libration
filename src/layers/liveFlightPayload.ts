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
import type { FlightPosition, FlightTrack } from "../core/watchedFlight";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const LIVE_FLIGHT_KIND = "liveFlight" as const;

export interface LiveFlightPayload {
  kind: typeof LIVE_FLIGHT_KIND;
  aircraft: string;
  label: string;
  position: FlightPosition;
  track: FlightTrack;
  credit: string;
  creditRow: number;
  pinNames: DrawnPinNames;
  presentation: object;
  readability?: OverlayReadabilityHints;
}

export function isLiveFlightPayload(data: unknown): data is LiveFlightPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === LIVE_FLIGHT_KIND
  );
}
