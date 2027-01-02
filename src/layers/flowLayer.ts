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
import type { FlowKind } from "../core/flow";
import { normalizeFlowPresentation, type FlowPresentation } from "../core/flowPresentation";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";
import type { FlowPayload } from "./flowPayload";

const NAMES: Readonly<Record<FlowKind, string>> = {
  wind: "Wind",
  jetStream: "Jet stream",
  waves: "Waves",
  seaCurrents: "Daily sea currents",
};

type FlowLayerOptions = {
  zIndex?: number;
  opacity?: number;
  presentation?: FlowPresentation;
};

/** Arrows that run with the wind, the waves, or the currents of the sea. */
function createLayerOf(kind: FlowKind, options: FlowLayerOptions): Layer {
  const { opacity = 1 } = options;
  const presentation = normalizeFlowPresentation(options.presentation);
  return {
    id: `layer.${kind}`,
    name: NAMES[kind],
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const view = time.dynamicDataLifecycle?.getPreparedFlow?.(kind) ?? null;
      if (view === null) return { visible: false, opacity, data: null };
      const data: FlowPayload = {
        kind,
        flow: view.flow,
        gust: view.gust,
        ...(view.waves && { waves: view.waves }),
        motionMs: presentation.isMoving ? (time.motionMs ?? null) : null,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}

export const createWindLayer = (options: FlowLayerOptions): Layer => createLayerOf("wind", options);
export const createJetStreamLayer = (options: FlowLayerOptions): Layer =>
  createLayerOf("jetStream", options);
export const createWavesLayer = (options: FlowLayerOptions): Layer => createLayerOf("waves", options);
export const createSeaCurrentsLayer = (options: FlowLayerOptions): Layer =>
  createLayerOf("seaCurrents", options);
