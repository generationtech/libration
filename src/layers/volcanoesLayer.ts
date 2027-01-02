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
import { eruptionsAt } from "../core/volcanicEruptions";
import { restingVolcanoes } from "../core/volcanoList";
import {
  normalizeVolcanoesPresentation,
  type VolcanoesPresentation,
} from "../core/volcanoesPresentation";
import type { DynamicSourceId } from "../lifecycle/dynamicSnapshotTypes";
import { eruptionsOfView } from "../lifecycle/volcanoArchive";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";
import { VOLCANOES_KIND, type VolcanoesPayload } from "./volcanoesPayload";

export const VOLCANOES_LAYER_ID = "layer.volcanoes";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The volcanoes that erupt at the time shown. */
export function createVolcanoesLayer(options: {
  sourceId: DynamicSourceId;
  zIndex?: number;
  opacity?: number;
  presentation?: VolcanoesPresentation;
  /** The pins that are drawn with names, to keep clear of. */
  pinNames?: DrawnPinNames;
}): Layer {
  const { sourceId, opacity = 1, pinNames = NO_PINS } = options;
  const presentation = normalizeVolcanoesPresentation(options.presentation);
  return {
    id: VOLCANOES_LAYER_ID,
    name: "Volcanoes",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const view = time.dynamicDataLifecycle?.getPreparedPointFeatures(sourceId) ?? null;
      const eruptions = view ? eruptionsAt(eruptionsOfView(view), time.now) : [];
      const data: VolcanoesPayload = {
        kind: VOLCANOES_KIND,
        eruptions,
        resting:
          presentation.showResting && time.volcanoes
            ? restingVolcanoes(time.volcanoes, eruptions)
            : [],
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: eruptions.length > 0 || data.resting.length > 0, opacity, data };
    },
  };
}
