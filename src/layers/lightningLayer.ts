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
import type { LightningPicture } from "../core/lightning";
import {
  normalizeLightningPresentation,
  type LightningPresentation,
} from "../core/lightningPresentation";
import { LIGHTNING_KIND, type LightningPayload } from "./lightningPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const LIGHTNING_LAYER_ID = "layer.lightning";

const NONE: readonly LightningPicture[] = [];

/** Where lightning was in the half hour before the time shown. */
export function createLightningLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: LightningPresentation;
}): Layer {
  const { opacity = 1 } = options;
  const presentation = normalizeLightningPresentation(options.presentation);
  return {
    id: LIGHTNING_LAYER_ID,
    name: "Lightning",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const pictures = time.dynamicDataLifecycle?.getPreparedLightning?.()?.pictures ?? NONE;
      const data: LightningPayload = { kind: LIGHTNING_KIND, pictures, presentation };
      return { visible: pictures.length > 0, opacity, data };
    },
  };
}
