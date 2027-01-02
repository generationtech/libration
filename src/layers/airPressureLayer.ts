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
  type AirPressurePresentation,
  normalizeAirPressurePresentation,
} from "../core/airPressurePresentation";
import { AIR_PRESSURE_KIND, type AirPressurePayload } from "./airPressurePayload";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const AIR_PRESSURE_LAYER_ID = "layer.airPressure";

/** Lines of equal air pressure, with highs and lows. */
export function createAirPressureLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: AirPressurePresentation;
  pinNames: DrawnPinNames;
}): Layer {
  const { opacity = 1, pinNames } = options;
  const presentation = normalizeAirPressurePresentation(options.presentation);
  return {
    id: AIR_PRESSURE_LAYER_ID,
    name: "Air pressure",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const view = time.dynamicDataLifecycle?.getPreparedAirPressure?.() ?? null;
      if (view === null) return { visible: false, opacity, data: null };
      const data: AirPressurePayload = {
        kind: AIR_PRESSURE_KIND,
        isobars: view.isobars,
        centers: view.centers,
        field: view.field,
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
