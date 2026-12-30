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

import { SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED } from "../config/sceneLayerOrder";
import { climateBandsFor } from "../core/climateBands";
import {
  type ClimateBandsPresentation,
  normalizeClimateBandsPresentation,
} from "../core/climateBandsPresentation";
import { obliquityDeg } from "../core/subsolarPoint";
import { CLIMATE_BANDS_KIND, type ClimateBandsPayload } from "./climateBandsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const CLIMATE_BANDS_LAYER_ID = "layer.climateBands";

/** The tropical, temperate, and polar bands: by the Sun, not by weather. */
export function createClimateBandsLayer(
  options: { zIndex?: number; opacity?: number; presentation?: ClimateBandsPresentation } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeClimateBandsPresentation(options.presentation);
  return {
    id: CLIMATE_BANDS_LAYER_ID,
    name: "Climate bands",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: ClimateBandsPayload = {
        kind: CLIMATE_BANDS_KIND,
        ...climateBandsFor(obliquityDeg(time.now)),
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
