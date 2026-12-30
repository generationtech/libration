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
import { getOverlayReadabilityFrameOrCompute } from "../core/overlayReadabilityFrame";
import {
  type SolarMeridiansPresentation,
  normalizeSolarMeridiansPresentation,
} from "../core/solarMeridiansPresentation";
import { subsolarPoint } from "../core/subsolarPoint";
import { SOLAR_MERIDIANS_KIND, type SolarMeridiansPayload } from "./solarMeridiansPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const SOLAR_MERIDIANS_LAYER_ID = "layer.solarMeridians";

/** The meridian where the Sun is at its highest, and the one opposite, where it is at its lowest. */
export function createSolarMeridiansLayer(
  options: { zIndex?: number; opacity?: number; presentation?: SolarMeridiansPresentation } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeSolarMeridiansPresentation(options.presentation);
  return {
    id: SOLAR_MERIDIANS_LAYER_ID,
    name: "Solar noon and midnight",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const noonLonDeg = subsolarPoint(time.now).lonDeg;
      const frame = getOverlayReadabilityFrameOrCompute(time);
      const data: SolarMeridiansPayload = {
        kind: SOLAR_MERIDIANS_KIND,
        noonLonDeg,
        midnightLonDeg: noonLonDeg > 0 ? noonLonDeg - 180 : noonLonDeg + 180,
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
