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

import type { LightningPicture } from "../core/lightning";
import type { LightningPresentation } from "../core/lightningPresentation";

export const LIGHTNING_KIND = "lightning" as const;

export interface LightningPayload {
  kind: typeof LIGHTNING_KIND;
  /** All that is known around the time shown. How far it is thinned depends on the scale of the map. */
  pictures: readonly LightningPicture[];
  presentation: LightningPresentation;
}

export function isLightningPayload(data: unknown): data is LightningPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === LIGHTNING_KIND
  );
}
