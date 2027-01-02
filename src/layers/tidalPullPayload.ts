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

import type { TidalPull } from "../core/tidalPull";
import type { TidalPullPresentation } from "../core/tidalPullPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const TIDAL_PULL_KIND = "tidalPull" as const;

export interface TidalPullPayload extends TidalPull {
  kind: typeof TIDAL_PULL_KIND;
  pinNames: DrawnPinNames;
  presentation: TidalPullPresentation;
  readability?: OverlayReadabilityHints;
}

export function isTidalPullPayload(data: unknown): data is TidalPullPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === TIDAL_PULL_KIND
  );
}
