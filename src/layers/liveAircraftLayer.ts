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
  type AircraftSnapshot,
  aircraftPlaceAt,
  isAircraftTime,
  type LiveAircraft,
} from "../core/liveAircraft";
import { FLIGHT_PROVIDERS } from "../relay/flightProviders";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { LIVE_AIRCRAFT_KIND, type LiveAircraftPayload } from "./liveAircraftPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import type { Layer, LayerState, TimeContext } from "./types";

export const LIVE_AIRCRAFT_LAYER_ID = "layer.liveAircraft";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };
/** An airliner takes twice as long to cross a pixel of a map that is zoomed in as far as it goes. */
const MOVE_EVERY_MS = 5000;

/** Every aircraft that is heard, moved on to where it is at the time shown. */
export function createLiveAircraftLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    pinNames?: DrawnPinNames;
    creditRow?: number;
  } = {},
): Layer {
  const { opacity = 1, pinNames = NO_PINS, creditRow = 0 } = options;
  const placed = createAircraftPlacer();
  return {
    id: LIVE_AIRCRAFT_LAYER_ID,
    name: "All aircraft",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const { aircraftSnapshot: snapshot, watchedFlight, now } = time;
      if (!snapshot || !isAircraftTime(snapshot, now)) {
        return { visible: false, opacity, data: null };
      }
      const data: LiveAircraftPayload = {
        kind: LIVE_AIRCRAFT_KIND,
        // The watched one has a mark and a layer of its own.
        ...placed(snapshot, watchedFlight?.aircraft ?? null, now),
        credit: FLIGHT_PROVIDERS[snapshot.provider].credit,
        creditRow,
        pinNames,
        presentation: {},
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: true, opacity, data };
    },
  };
}

type Placed = Pick<LiveAircraftPayload, "aircraft" | "lonLat">;

/** Gives the same places back until the aircraft have moved, so that they need not be drawn anew. */
function createAircraftPlacer(): (
  snapshot: AircraftSnapshot,
  without: string | null,
  nowMs: number,
) => Placed {
  let list: {
    snapshot: AircraftSnapshot;
    without: string | null;
    aircraft: readonly LiveAircraft[];
  } | null = null;
  let kept: { tick: number; placed: Placed } | null = null;
  return (snapshot, without, nowMs) => {
    if (list?.snapshot !== snapshot || list.without !== without) {
      const aircraft = snapshot.aircraft.filter((one) => one.aircraft !== without);
      list = { snapshot, without, aircraft };
      kept = null;
    }
    const tick = Math.floor(nowMs / MOVE_EVERY_MS);
    if (kept?.tick !== tick) {
      const { aircraft } = list;
      const lonLat = new Float64Array(aircraft.length * 2);
      aircraft.forEach((one, i) => {
        const { lonDeg, latDeg } = aircraftPlaceAt(one, tick * MOVE_EVERY_MS);
        lonLat[i * 2] = lonDeg;
        lonLat[i * 2 + 1] = latDeg;
      });
      kept = { tick, placed: { aircraft, lonLat } };
    }
    return kept.placed;
  };
}
