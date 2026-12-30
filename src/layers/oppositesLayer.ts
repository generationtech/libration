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
import { oppositePoint } from "../core/greatCircle";
import {
  type OppositesPresentation,
  normalizeOppositesPresentation,
} from "../core/oppositesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import {
  type OppositePlace,
  OPPOSITES_KIND,
  type OppositesPayload,
} from "./oppositesPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const OPPOSITES_LAYER_ID = "layer.opposites";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The places straight through the Earth from the owner's pins. */
export function createOppositesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: OppositesPresentation;
    /** The pins that are drawn with names, to keep clear of. */
    pinNames?: DrawnPinNames;
    /** The pins to find the opposites of, drawn or not. */
    pins?: readonly { readonly name: string; readonly lonDeg: number; readonly latDeg: number }[];
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeOppositesPresentation(options.presentation);
  const pinNames = options.pinNames ?? NO_PINS;
  const places = (options.pins ?? []).map(
    (pin): OppositePlace => ({ ...oppositePoint(pin), text: `Opposite ${pin.name}` }),
  );
  return {
    id: OPPOSITES_LAYER_ID,
    name: "Opposite points",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: OppositesPayload = {
        kind: OPPOSITES_KIND,
        places,
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: places.length > 0, opacity, data };
    },
  };
}
