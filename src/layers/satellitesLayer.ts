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
  isOrbitGood,
  ISS_CATALOGUE_NUMBER,
  type Satellite,
  satelliteOf,
  type SatelliteOrbit,
  satellitePath,
  satellitePathStepMs,
  satellitePlaceAt,
  TIANGONG_CATALOGUE_NUMBER,
} from "../core/satellites";
import {
  isMainSpacecraft,
  normalizeSatellitesPresentation,
  type SatelliteGroupId,
  type SatellitesPresentation,
  shownSatelliteGroups,
} from "../core/satellitesPresentation";
import { viewingArea } from "../core/viewingArea";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import { type DrawnSatellite, SATELLITES_KIND, type SatellitesPayload } from "./satellitesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const SATELLITES_LAYER_ID = "layer.satellites";

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The chosen satellites where they are at the time shown, by their orbits as measured around now. */
export function createSatellitesLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: SatellitesPresentation;
  pinNames?: DrawnPinNames;
  /** Then it has a mark of its own. */
  issDrawn?: boolean;
}): Layer {
  const { opacity = 1, pinNames = NO_PINS, issDrawn = false } = options;
  const presentation = normalizeSatellitesPresentation(options.presentation);
  const groups = shownSatelliteGroups(presentation);
  const named = new WeakMap<SatelliteOrbit, Satellite>();
  const pathOf = createPathKeeper();

  const satelliteIn = (group: SatelliteGroupId, orbit: SatelliteOrbit): Satellite => {
    let satellite = named.get(orbit);
    if (satellite === undefined) {
      satellite = satelliteOf(orbit, group);
      named.set(orbit, satellite);
    }
    return satellite;
  };

  return {
    id: SATELLITES_LAYER_ID,
    name: "Satellites",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const { now, clickedSatellite } = time;
      const orbitsOf = (group: SatelliteGroupId): readonly SatelliteOrbit[] =>
        time.dynamicDataLifecycle?.getPreparedSatellites?.(group)?.orbits ?? [];
      const seen = new Set<string>(issDrawn ? [ISS_CATALOGUE_NUMBER] : []);
      const clicked: DrawnSatellite[] = [];
      const others: DrawnSatellite[] = [];
      for (const group of groups) {
        for (const orbit of orbitsOf(group)) {
          if (group === "tiangong" && orbit.id !== TIANGONG_CATALOGUE_NUMBER) continue;
          if (seen.has(orbit.id) || !isOrbitGood(orbit, now)) continue;
          const place = satellitePlaceAt(orbit, now);
          if (place === null) continue;
          seen.add(orbit.id);
          const isClicked = orbit.id === clickedSatellite;
          const isMain = isClicked || isMainSpacecraft(group);
          const hasArea =
            presentation.areas === "all" || (presentation.areas === "main" && isMain);
          (isClicked ? clicked : others).push({
            satellite: satelliteIn(group, orbit),
            place,
            isMain,
            area: hasArea ? viewingArea(place, place.heightKm) : null,
            path: presentation.paths && isMain ? pathOf(orbit, now) : null,
          });
        }
      }
      const satellites = [...clicked, ...others];
      const data: SatellitesPayload = {
        kind: SATELLITES_KIND,
        satellites,
        nearStations: groups.includes("tiangong") ? orbitsOf("tiangong") : [],
        pinNames,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      return { visible: satellites.length > 0, opacity, data };
    },
  };
}

/** Works a path out only when its satellite has gone on by a step. */
function createPathKeeper(): (orbit: SatelliteOrbit, nowMs: number) => Float64Array {
  const kept = new WeakMap<SatelliteOrbit, { readonly fromMs: number; readonly path: Float64Array }>();
  return (orbit, nowMs) => {
    const stepMs = satellitePathStepMs(orbit);
    const fromMs = Math.floor(nowMs / stepMs) * stepMs;
    let last = kept.get(orbit);
    if (last?.fromMs !== fromMs) {
      last = { fromMs, path: satellitePath(orbit, fromMs) };
      kept.set(orbit, last);
    }
    return last.path;
  };
}
