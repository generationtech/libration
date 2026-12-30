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
import type { OppositesPresentation } from "../core/oppositesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const OPPOSITES_KIND = "opposites" as const;

/** The place straight through the Earth from a pin. */
export type OppositePlace = LonLat & { readonly text: string };

export interface OppositesPayload {
  kind: typeof OPPOSITES_KIND;
  places: readonly OppositePlace[];
  pinNames: DrawnPinNames;
  presentation: OppositesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isOppositesPayload(data: unknown): data is OppositesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === OPPOSITES_KIND
  );
}
