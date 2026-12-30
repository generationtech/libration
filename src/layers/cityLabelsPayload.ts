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

import type { CityLabelsPresentation } from "../core/cityLabelsPresentation";
import type { MapPlace } from "../core/earthMap";
import type { CityPinsScale } from "./cityPinsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const CITY_LABELS_KIND = "cityLabels" as const;

/** The names the city pins draw, for other names to keep clear of. */
export type DrawnPinNames = {
  readonly scale: CityPinsScale;
  /** Some have a second line, with their time. */
  readonly pins: readonly {
    readonly lonDeg: number;
    readonly latDeg: number;
    readonly name: string;
    readonly hasTime: boolean;
  }[];
};

export interface CityLabelsPayload {
  kind: typeof CITY_LABELS_KIND;
  /** Most important first. */
  places: readonly MapPlace[];
  pinNames: DrawnPinNames;
  presentation: CityLabelsPresentation;
  readability?: OverlayReadabilityHints;
}

export function isCityLabelsPayload(data: unknown): data is CityLabelsPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === CITY_LABELS_KIND
  );
}
