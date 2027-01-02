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
import { floodsAt } from "../core/floods";
import { normalizeFloodsPresentation, type FloodsPresentation } from "../core/floodsPresentation";
import type { DynamicSourceId } from "../lifecycle/dynamicSnapshotTypes";
import { floodsOfView } from "../lifecycle/floodArchive";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { FLOODS_KIND, type FloodsPayload } from "./floodsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const FLOODS_LAYER_ID = "layer.floods";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The floods that go on at the time shown. */
export function createFloodsLayer(options: {
  sourceId: DynamicSourceId;
  zIndex?: number;
  opacity?: number;
  presentation?: FloodsPresentation;
  /** The pins that are drawn with names, to keep clear of. */
  pinNames?: DrawnPinNames;
}): Layer {
  const { sourceId, opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeFloodsPresentation(options.presentation);
  return {
    id: FLOODS_LAYER_ID,
    name: "Floods",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const view = time.dynamicDataLifecycle?.getPreparedPointFeatures(sourceId) ?? null;
      const floods = view ? floodsAt(floodsOfView(view), time.now) : [];
      const data: FloodsPayload = {
        kind: FLOODS_KIND,
        floods: presentation.severeOnly ? floods.filter(({ alert }) => alert !== "green") : floods,
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: data.floods.length > 0, opacity, data };
    },
  };
}
