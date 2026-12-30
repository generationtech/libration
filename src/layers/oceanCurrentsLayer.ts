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
import type { EarthMap } from "../core/earthMap";
import {
  type OceanCurrentsPresentation,
  normalizeOceanCurrentsPresentation,
} from "../core/oceanCurrentsPresentation";
import {
  OCEAN_CURRENTS_KIND,
  type OceanCurrentLines,
  type OceanCurrentsPayload,
} from "./oceanCurrentsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const OCEAN_CURRENTS_LAYER_ID = "layer.oceanCurrents";

/** Asked for by the licence of the bundled data (`src/assets/earth/README.md`). */
export const OCEAN_CURRENTS_CREDIT = "Currents: NOAA Global Drifter Program (CC BY)";

/** Weak currents first, so that strong ones are drawn over them. */
const KINDS: readonly (Omit<OceanCurrentLines, "lines"> & { kind: string })[] = [
  { kind: "even", warmth: "even", isStrong: false },
  { kind: "cold", warmth: "cold", isStrong: false },
  { kind: "warm", warmth: "warm", isStrong: false },
  { kind: "evenStrong", warmth: "even", isStrong: true },
  { kind: "coldStrong", warmth: "cold", isStrong: true },
  { kind: "warmStrong", warmth: "warm", isStrong: true },
];

/** The mean currents at the surface of the sea over a year, whatever the time shown. */
export function createOceanCurrentsLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: OceanCurrentsPresentation;
    creditRow?: number;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeOceanCurrentsPresentation(options.presentation);
  const currentsOf = (map: EarthMap): OceanCurrentLines[] =>
    KINDS.map(({ kind, ...current }) => ({ ...current, lines: map.lines[kind] ?? [] }));
  return {
    id: OCEAN_CURRENTS_LAYER_ID,
    name: "Ocean currents",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.oceanCurrents;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const data: OceanCurrentsPayload = {
        kind: OCEAN_CURRENTS_KIND,
        currents: currentsOf(map),
        names: presentation.showNames ? map.labels : [],
        credit: OCEAN_CURRENTS_CREDIT,
        creditRow: options.creditRow ?? 0,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
