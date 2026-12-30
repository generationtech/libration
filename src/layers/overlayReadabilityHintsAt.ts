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

import { getOverlayReadabilityFrameOrCompute } from "../core/overlayReadabilityFrame";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";
import type { TimeContext } from "./types";

/** The hints for a layer that covers the whole map. */
export function overlayReadabilityHintsAt(time: TimeContext): OverlayReadabilityHints {
  const frame = getOverlayReadabilityFrameOrCompute(time);
  return {
    nightVeil01: frame.globalReadabilityVeil01,
    overlayReadabilityLiftScale01: frame.substrateOverlayReadabilityLiftScale01,
  };
}
