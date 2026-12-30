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
import { distanceKm, greatCircleLonLat, type LonLat } from "../core/greatCircle";
import { createMapLine } from "../core/mapLine";
import { type RoutesPresentation, normalizeRoutesPresentation } from "../core/routesPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { type MapRoute, ROUTES_KIND, type RoutesPayload } from "./routesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const ROUTES_LAYER_ID = "layer.routes";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The owner's routes, each the shortest way from stop to stop. */
export function createRoutesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: RoutesPresentation;
    pinNames?: DrawnPinNames;
    routes?: readonly { readonly name: string; readonly stops: readonly LonLat[] }[];
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeRoutesPresentation(options.presentation);
  const pinNames = options.pinNames ?? NO_PINS;
  const routes = (options.routes ?? []).map(({ name, stops }) => createMapRoute(name, stops));
  return {
    id: ROUTES_LAYER_ID,
    name: "Routes",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data: RoutesPayload = {
        kind: ROUTES_KIND,
        routes,
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: routes.length > 0, opacity, data };
    },
  };
}

export function createMapRoute(name: string, stops: readonly LonLat[]): MapRoute {
  const km = stops.reduce((sum, stop, i) => sum + (i > 0 ? distanceKm(stops[i - 1]!, stop) : 0), 0);
  const rounded = km < 1000 ? Math.round(km) : Math.round(km / 10) * 10;
  return {
    line: createMapLine(greatCircleLonLat(stops)),
    stops,
    text: `${name} · ${rounded.toLocaleString("en-US")} km`,
  };
}
