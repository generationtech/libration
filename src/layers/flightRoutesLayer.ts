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
import { FLIGHT_ROUTES_AIRPORTS, FLIGHT_ROUTES_DENSITY_IDS } from "../core/flightRoutes";
import {
  type FlightRoutesPresentation,
  normalizeFlightRoutesPresentation,
} from "../core/flightRoutesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { FLIGHT_ROUTES_KIND, type FlightRoutesPayload } from "./flightRoutesPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const FLIGHT_ROUTES_LAYER_ID = "layer.flightRoutes";

/** Asked for by the licence of the bundled data (`src/assets/earth/README.md`). */
export const FLIGHT_ROUTES_CREDIT = "Flights of 2019: GAIA, Teoh et al. (CC BY)";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The shortest ways between airports that had flights between them in 2019, whatever the time shown. */
export function createFlightRoutesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: FlightRoutesPresentation;
    pinNames?: DrawnPinNames;
    creditRow?: number;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeFlightRoutesPresentation(options.presentation);
  const { density, showNames } = presentation;
  const kinds = FLIGHT_ROUTES_DENSITY_IDS.slice(0, FLIGHT_ROUTES_DENSITY_IDS.indexOf(density) + 1);
  return {
    id: FLIGHT_ROUTES_LAYER_ID,
    name: "Flight routes",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.earthMaps?.flightRoutes;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const data: FlightRoutesPayload = {
        kind: FLIGHT_ROUTES_KIND,
        routes: kinds.flatMap((kind) => map.lines[kind] ?? []),
        cities: showNames ? map.places.slice(0, FLIGHT_ROUTES_AIRPORTS[density]) : [],
        pinNames: options.pinNames ?? NO_PINS,
        credit: FLIGHT_ROUTES_CREDIT,
        creditRow: options.creditRow ?? 0,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
