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
import { dayLengths } from "../core/dayLength";
import {
  type DayLengthPresentation,
  normalizeDayLengthPresentation,
} from "../core/dayLengthPresentation";
import { subsolarPoint } from "../core/subsolarPoint";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { DAY_LENGTH_KIND, type DayLengthPayload } from "./dayLengthPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const DAY_LENGTH_LAYER_ID = "layer.dayLength";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** Latitudes with the same hours of daylight on the day shown. */
export function createDayLengthLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: DayLengthPresentation;
  pinNames?: DrawnPinNames;
} = {}): Layer {
  const { opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeDayLengthPresentation(options.presentation);
  return {
    id: DAY_LENGTH_LAYER_ID,
    name: "Length of day",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: DayLengthPayload = {
        kind: DAY_LENGTH_KIND,
        ...dayLengths(subsolarPoint(time.now).latDeg),
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
