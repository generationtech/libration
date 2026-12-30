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
  type CountryBordersPresentation,
  normalizeCountryBordersPresentation,
} from "../core/countryBordersPresentation";
import { COUNTRY_BORDERS_KIND, type CountryBordersPayload } from "./countryBordersPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const COUNTRY_BORDERS_LAYER_ID = "layer.countryBorders";

/** Borders on land between countries, today's whatever the time shown. */
export function createCountryBordersLayer(
  options: { zIndex?: number; opacity?: number; presentation?: CountryBordersPresentation } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeCountryBordersPresentation(options.presentation);
  return {
    id: COUNTRY_BORDERS_LAYER_ID,
    name: "Country borders",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.countryBorders;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const data: CountryBordersPayload = {
        kind: COUNTRY_BORDERS_KIND,
        agreed: map.lines.agreed ?? [],
        disputed: map.lines.disputed ?? [],
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
