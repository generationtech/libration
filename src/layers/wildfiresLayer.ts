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
import {
  normalizeWildfiresPresentation,
  type WildfiresPresentation,
} from "../core/wildfiresPresentation";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";
import { WILDFIRES_KIND, type WildfiresPayload } from "./wildfiresPayload";

export const WILDFIRES_LAYER_ID = "layer.wildfires";

const STEP_MS = 10 * 60_000;

/** The fires that satellites saw in the day before the time shown. */
export function createWildfiresLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: WildfiresPresentation;
}): Layer {
  const { opacity = 1 } = options;
  const presentation = normalizeWildfiresPresentation(options.presentation);
  return {
    id: WILDFIRES_LAYER_ID,
    name: "Wildfires",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const sightings = time.dynamicDataLifecycle?.getPreparedWildfires?.()?.days ?? [];
      const data: WildfiresPayload = {
        kind: WILDFIRES_KIND,
        sightings,
        untilMs: Math.floor(time.now / STEP_MS) * STEP_MS,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: sightings.length > 0, opacity, data };
    },
  };
}
