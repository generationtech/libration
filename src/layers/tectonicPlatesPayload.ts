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
import type { TectonicPlatesPresentation } from "../core/tectonicPlatesPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const TECTONIC_PLATES_KIND = "tectonicPlates" as const;

export interface TectonicPlatesPayload {
  kind: typeof TECTONIC_PLATES_KIND;
  /** Where plates part: ridges and rifts. */
  spreading: readonly MapLine[];
  /** Where they slide past each other. */
  transform: readonly MapLine[];
  /** Where one goes under the other, which is on the left as the line goes. */
  subduction: readonly MapLine[];
  /** Where they meet and neither goes under. */
  collision: readonly MapLine[];
  /** Empty when names are off. */
  names: readonly MapLabel[];
  credit: string;
  /** How many credits of other layers stand above this one. */
  creditRow: number;
  presentation: TectonicPlatesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isTectonicPlatesPayload(data: unknown): data is TectonicPlatesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === TECTONIC_PLATES_KIND
  );
}
