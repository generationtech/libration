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

import type { FireSightings } from "../core/wildfires";
import type { WildfiresPresentation } from "../core/wildfiresPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const WILDFIRES_KIND = "wildfires" as const;

export interface WildfiresPayload {
  kind: typeof WILDFIRES_KIND;
  /** All that is known around the time shown. How far it is thinned depends on the scale of the map. */
  sightings: readonly FireSightings[];
  /** Those seen in the day before this are shown. In steps, so that the same picture serves many frames. */
  untilMs: number;
  presentation: WildfiresPresentation;
  readability?: OverlayReadabilityHints;
}

export function isWildfiresPayload(data: unknown): data is WildfiresPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === WILDFIRES_KIND
  );
}
