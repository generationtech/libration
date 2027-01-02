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

import type { LocatorGridPresentation } from "../core/locatorGridPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const LOCATOR_GRID_KIND = "locatorGrid" as const;

export interface LocatorGridPayload {
  kind: typeof LOCATOR_GRID_KIND;
  presentation: LocatorGridPresentation;
  readability?: OverlayReadabilityHints;
}

export function isLocatorGridPayload(data: unknown): data is LocatorGridPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === LOCATOR_GRID_KIND
  );
}
