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
import { subsolarPoint } from "../core/subsolarPoint";
import { twilightLines } from "../core/twilightLines";
import {
  type TwilightLinesPresentation,
  normalizeTwilightLinesPresentation,
} from "../core/twilightLinesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { TWILIGHT_LINES_KIND, type TwilightLinesPayload } from "./twilightLinesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const TWILIGHT_LINES_LAYER_ID = "layer.twilightLines";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** Where the Sun rises and sets, and where each twilight begins and ends. */
export function createTwilightLinesLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: TwilightLinesPresentation;
  pinNames?: DrawnPinNames;
} = {}): Layer {
  const { opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeTwilightLinesPresentation(options.presentation);
  return {
    id: TWILIGHT_LINES_LAYER_ID,
    name: "Twilight lines",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: TwilightLinesPayload = {
        kind: TWILIGHT_LINES_KIND,
        lines: twilightLines(subsolarPoint(time.now)),
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
