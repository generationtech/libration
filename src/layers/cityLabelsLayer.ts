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
  type CityLabelsPresentation,
  normalizeCityLabelsPresentation,
} from "../core/cityLabelsPresentation";
import {
  CITY_LABELS_KIND,
  type CityLabelsPayload,
  type DrawnPinNames,
} from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const CITY_LABELS_LAYER_ID = "layer.cityLabels";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** Names of the cities of the world, as many as have room. */
export function createCityLabelsLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: CityLabelsPresentation;
    pinNames?: DrawnPinNames;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeCityLabelsPresentation(options.presentation);
  const pinNames = options.pinNames ?? NO_PINS;
  return {
    id: CITY_LABELS_LAYER_ID,
    name: "City labels",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.cityLabels;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const data: CityLabelsPayload = {
        kind: CITY_LABELS_KIND,
        places: map.places,
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
