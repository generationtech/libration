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
import { createFlightTracker, flightAt } from "../core/watchedFlight";
import { FLIGHT_PROVIDERS } from "../relay/flightProviders";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { LIVE_FLIGHT_KIND, type LiveFlightPayload } from "./liveFlightPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const LIVE_FLIGHT_LAYER_ID = "layer.liveFlight";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The flight the user looked up, where it is at the time shown, and the way it came. */
export function createLiveFlightLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    pinNames?: DrawnPinNames;
    creditRow?: number;
  } = {},
): Layer {
  const { opacity = 1, pinNames = NO_PINS, creditRow = 0 } = options;
  const trackOf = createFlightTracker();
  return {
    id: LIVE_FLIGHT_LAYER_ID,
    name: "Live flight",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const flight = time.watchedFlight;
      const position = flight && flightAt(flight, time.now);
      if (!position) {
        return { visible: false, opacity, data: null };
      }
      const data: LiveFlightPayload = {
        kind: LIVE_FLIGHT_KIND,
        aircraft: flight.aircraft,
        label: flight.label,
        position,
        track: trackOf(flight, time.now),
        credit: FLIGHT_PROVIDERS[flight.provider].credit,
        creditRow,
        pinNames,
        presentation: {},
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}
