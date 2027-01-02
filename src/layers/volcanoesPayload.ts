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
import type { VolcanicEruption } from "../core/volcanicEruptions";
import type { Volcano } from "../core/volcanoList";
import type { VolcanoesPresentation } from "../core/volcanoesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const VOLCANOES_KIND = "volcanoes" as const;

export interface VolcanoesPayload {
  kind: typeof VOLCANOES_KIND;
  /** Those that go on at the time shown, one for each volcano, the latest to start first. */
  eruptions: readonly VolcanicEruption[];
  /** The others, if they are wanted and the list has loaded. */
  resting: readonly Volcano[];
  pinNames: DrawnPinNames;
  presentation: VolcanoesPresentation;
  readability?: OverlayReadabilityHints;
}

export function isVolcanoesPayload(data: unknown): data is VolcanoesPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === VOLCANOES_KIND
  );
}
