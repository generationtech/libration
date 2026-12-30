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

import type { MapLabel, MapLine } from "../core/mapLine";
import type { OceanCurrentsPresentation } from "../core/oceanCurrentsPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const OCEAN_CURRENTS_KIND = "oceanCurrents" as const;

/** Lines go the way the water does. */
export type OceanCurrentLines = {
  /** Against the mean of the sea at the same latitude; `even` is close to it. */
  readonly warmth: "warm" | "cold" | "even";
  readonly isStrong: boolean;
  readonly lines: readonly MapLine[];
};

export interface OceanCurrentsPayload {
  kind: typeof OCEAN_CURRENTS_KIND;
  currents: readonly OceanCurrentLines[];
  /** Empty when names are off. */
  names: readonly MapLabel[];
  credit: string;
  /** How many credits of other layers stand above this one. */
  creditRow: number;
  presentation: OceanCurrentsPresentation;
  readability?: OverlayReadabilityHints;
}

export function isOceanCurrentsPayload(data: unknown): data is OceanCurrentsPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === OCEAN_CURRENTS_KIND
  );
}
