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

import type { LunarHorizonCurves, SphericalArea } from "../core/lunarHorizon";
import type { LunarHorizonPresentation } from "../core/lunarHorizonPresentation";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const LUNAR_HORIZON_KIND = "lunarHorizon" as const;

export interface LunarHorizonPayload {
  kind: typeof LUNAR_HORIZON_KIND;
  curves: LunarHorizonCurves;
  /** Where the Moon is up in a dark sky; null when nowhere, or when the tint is off. */
  moonlitArea: SphericalArea | null;
  presentation: LunarHorizonPresentation;
  readability?: OverlayReadabilityHints;
}

export function isLunarHorizonPayload(data: unknown): data is LunarHorizonPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === LUNAR_HORIZON_KIND
  );
}
