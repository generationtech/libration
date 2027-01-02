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
import { createTidalPull } from "../core/tidalPull";
import {
  type TidalPullPresentation,
  normalizeTidalPullPresentation,
} from "../core/tidalPullPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { TIDAL_PULL_KIND, type TidalPullPayload } from "./tidalPullPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const TIDAL_PULL_LAYER_ID = "layer.tidalPull";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** How high Sun and Moon would raise a sea that covered the Earth. */
export function createTidalPullLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: TidalPullPresentation;
  pinNames?: DrawnPinNames;
} = {}): Layer {
  const { opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeTidalPullPresentation(options.presentation);
  const pullAt = createTidalPull();
  return {
    id: TIDAL_PULL_LAYER_ID,
    name: "Pull of the tide",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: TidalPullPayload = {
        kind: TIDAL_PULL_KIND,
        ...pullAt(time.now),
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
