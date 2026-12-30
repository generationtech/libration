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
import { lunarHorizonCurves, moonlitNightArea } from "../core/lunarHorizon";
import {
  type LunarHorizonPresentation,
  normalizeLunarHorizonPresentation,
} from "../core/lunarHorizonPresentation";
import { getOverlayReadabilityFrameOrCompute } from "../core/overlayReadabilityFrame";
import { sublunarPoint } from "../core/sublunarPoint";
import { subsolarPoint } from "../core/subsolarPoint";
import { LUNAR_HORIZON_KIND, type LunarHorizonPayload } from "./lunarHorizonPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const LUNAR_HORIZON_LAYER_ID = "layer.lunarHorizon";

/** The line where the Moon is on the horizon, and the area where it lights a dark sky. */
export function createLunarHorizonLayer(
  options: { zIndex?: number; opacity?: number; presentation?: LunarHorizonPresentation } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeLunarHorizonPresentation(options.presentation);
  return {
    id: LUNAR_HORIZON_LAYER_ID,
    name: "Lunar horizon",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const moon = sublunarPoint(time.now);
      const frame = getOverlayReadabilityFrameOrCompute(time);
      const data: LunarHorizonPayload = {
        kind: LUNAR_HORIZON_KIND,
        curves: lunarHorizonCurves(moon),
        moonlitArea: presentation.moonlitAreaVisible
          ? moonlitNightArea(moon, subsolarPoint(time.now))
          : null,
        presentation,
        readability: {
          nightVeil01: frame.globalReadabilityVeil01,
          overlayReadabilityLiftScale01: frame.substrateOverlayReadabilityLiftScale01,
        },
      };
      return { visible: true, opacity, data };
    },
  };
}
