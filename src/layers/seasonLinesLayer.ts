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
import { seasonLines } from "../core/seasonLines";
import {
  type SeasonLinesPresentation,
  normalizeSeasonLinesPresentation,
} from "../core/seasonLinesPresentation";
import { obliquityDeg, subsolarPoint } from "../core/subsolarPoint";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { SEASON_LINES_KIND, type SeasonLinesPayload } from "./seasonLinesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const SEASON_LINES_LAYER_ID = "layer.seasonLines";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** Where day and night meet today, beside where they do on the days the seasons turn. */
export function createSeasonLinesLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: SeasonLinesPresentation;
  pinNames?: DrawnPinNames;
} = {}): Layer {
  const { opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeSeasonLinesPresentation(options.presentation);
  return {
    id: SEASON_LINES_LAYER_ID,
    name: "Solstice and equinox lines",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: SeasonLinesPayload = {
        kind: SEASON_LINES_KIND,
        lines: seasonLines(subsolarPoint(time.now), obliquityDeg(time.now)),
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
