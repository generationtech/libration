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
import type { WindKind } from "../core/wind";
import { normalizeWindPresentation, type WindPresentation } from "../core/windPresentation";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";
import type { WindPayload } from "./windPayload";

const NAMES: Readonly<Record<WindKind, string>> = { wind: "Wind", jetStream: "Jet stream" };

type WindLayerOptions = {
  zIndex?: number;
  opacity?: number;
  presentation?: WindPresentation;
};

/** Arrows that run with the wind, near the ground or at the height of the jet stream. */
function createLayerOf(kind: WindKind, options: WindLayerOptions): Layer {
  const { opacity = 1 } = options;
  const presentation = normalizeWindPresentation(options.presentation);
  return {
    id: `layer.${kind}`,
    name: NAMES[kind],
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const view = time.dynamicDataLifecycle?.getPreparedWind?.(kind) ?? null;
      if (view === null) return { visible: false, opacity, data: null };
      const data: WindPayload = {
        kind,
        wind: view.wind,
        gust: view.gust,
        motionMs: presentation.isMoving ? (time.motionMs ?? null) : null,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}

export const createWindLayer = (options: WindLayerOptions): Layer => createLayerOf("wind", options);
export const createJetStreamLayer = (options: WindLayerOptions): Layer =>
  createLayerOf("jetStream", options);
