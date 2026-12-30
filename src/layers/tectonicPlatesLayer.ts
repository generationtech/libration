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
  type TectonicPlatesPresentation,
  normalizeTectonicPlatesPresentation,
} from "../core/tectonicPlatesPresentation";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { TECTONIC_PLATES_KIND, type TectonicPlatesPayload } from "./tectonicPlatesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const TECTONIC_PLATES_LAYER_ID = "layer.tectonicPlates";

/** Asked for by the licence of the bundled data (`src/assets/earth/README.md`). */
export const TECTONIC_PLATES_CREDIT = "Plates: Hugo Ahlenius, Nordpil, and Peter Bird (ODC-By)";

/** The boundaries of Earth's plates, by what happens there, and the names of the plates. */
export function createTectonicPlatesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: TectonicPlatesPresentation;
    creditRow?: number;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeTectonicPlatesPresentation(options.presentation);
  return {
    id: TECTONIC_PLATES_LAYER_ID,
    name: "Tectonic plates",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.tectonicPlates;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const { spreading = [], transform = [], subduction = [], collision = [] } = map.lines;
      const data: TectonicPlatesPayload = {
        kind: TECTONIC_PLATES_KIND,
        spreading,
        transform,
        subduction,
        collision,
        names: presentation.showNames ? map.labels : [],
        credit: TECTONIC_PLATES_CREDIT,
        creditRow: options.creditRow ?? 0,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
