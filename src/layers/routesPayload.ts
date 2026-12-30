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

import type { LonLat } from "../core/greatCircle";
import type { MapLine } from "../core/mapLine";
import type { RoutesPresentation } from "../core/routesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const ROUTES_KIND = "routes" as const;

export type MapRoute = {
  readonly line: MapLine;
  readonly stops: readonly LonLat[];
  /** The name and the length. */
  readonly text: string;
};

export interface RoutesPayload {
  kind: typeof ROUTES_KIND;
  routes: readonly MapRoute[];
  pinNames: DrawnPinNames;
  presentation: RoutesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isRoutesPayload(data: unknown): data is RoutesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === ROUTES_KIND
  );
}
