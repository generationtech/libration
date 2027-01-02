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
  type LocatorGridPresentation,
  normalizeLocatorGridPresentation,
} from "../core/locatorGridPresentation";
import { LOCATOR_GRID_KIND, type LocatorGridPayload } from "./locatorGridPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const LOCATOR_GRID_LAYER_ID = "layer.locatorGrid";

/** The grid by which radio amateurs say where they are. */
export function createLocatorGridLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: LocatorGridPresentation;
} = {}): Layer {
  const { opacity = 1 } = options;
  const presentation = normalizeLocatorGridPresentation(options.presentation);
  return {
    id: LOCATOR_GRID_LAYER_ID,
    name: "Locator grid",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: LocatorGridPayload = {
        kind: LOCATOR_GRID_KIND,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
