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
import { airQualityAt, isAirBad } from "../core/airQuality";
import {
  normalizeAirQualityPresentation,
  type AirQualityPresentation,
} from "../core/airQualityPresentation";
import { AIR_QUALITY_KIND, type AirQualityPayload } from "./airQualityPayload";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const AIR_QUALITY_LAYER_ID = "layer.airQuality";

/** How clean the air is at pins and great cities at the time shown. */
export function createAirQualityLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: AirQualityPresentation;
  pinNames?: DrawnPinNames;
}): Layer {
  const { opacity = 1, pinNames = { scale: "medium", pins: [] } } = options;
  const presentation = normalizeAirQualityPresentation(options.presentation);
  const { scale, badOnly } = presentation;
  return {
    id: AIR_QUALITY_LAYER_ID,
    name: "Air quality",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const known = time.dynamicDataLifecycle?.getPreparedAirQuality?.() ?? [];
      const readings = known
        .flatMap((view) => airQualityAt(view, time.now, scale))
        .filter(({ index }) => !badOnly || isAirBad(index, scale));
      const data: AirQualityPayload = { kind: AIR_QUALITY_KIND, readings, pinNames, presentation };
      return { visible: readings.length > 0, opacity, data };
    },
  };
}
