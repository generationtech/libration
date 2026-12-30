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
  type ShippingLanesPresentation,
  normalizeShippingLanesPresentation,
} from "../core/shippingLanesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import {
  SHIPPING_LANES_KIND,
  type ShippingLaneLines,
  type ShippingLanesPayload,
} from "./shippingLanesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const SHIPPING_LANES_LAYER_ID = "layer.shippingLanes";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** Small lanes first, so that the main ones are drawn over them. */
const RANKS: readonly ShippingLaneLines["rank"][] = ["small", "middle", "main"];

/** The shortest ways by sea between large ports. Where ships are at the time shown is not known. */
export function createShippingLanesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: ShippingLanesPresentation;
    pinNames?: DrawnPinNames;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeShippingLanesPresentation(options.presentation);
  return {
    id: SHIPPING_LANES_LAYER_ID,
    name: "Shipping lanes",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.shippingLanes;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const data: ShippingLanesPayload = {
        kind: SHIPPING_LANES_KIND,
        lanes: RANKS.map((rank) => ({ rank, lines: map.lines[rank] ?? [] })),
        places: presentation.showNames ? map.places : [],
        pinNames: options.pinNames ?? NO_PINS,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
