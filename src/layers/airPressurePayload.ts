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

import type { Isobar, PressureCenter } from "../core/airPressure";
import type { AirPressurePresentation } from "../core/airPressurePresentation";
import type { NumberField } from "../core/numberField";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const AIR_PRESSURE_KIND = "airPressure" as const;

export interface AirPressurePayload {
  kind: typeof AIR_PRESSURE_KIND;
  isobars: readonly Isobar[];
  /** The most unusual first. */
  centers: readonly PressureCenter[];
  /** For a click on the map. */
  field: NumberField;
  pinNames: DrawnPinNames;
  presentation: AirPressurePresentation;
  readability?: OverlayReadabilityHints;
}

export function isAirPressurePayload(data: unknown): data is AirPressurePayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === AIR_PRESSURE_KIND
  );
}
