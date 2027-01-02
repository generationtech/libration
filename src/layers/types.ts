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

import type { OverlayReadabilityFrame } from "../core/overlayReadabilityFrame";
import type { EclipseFrame } from "../core/eclipse/solarEclipseTypes";
import type { EarthMaps } from "../core/earthMap";
import type { AircraftSnapshot } from "../core/liveAircraft";
import type { WatchedFlight } from "../core/watchedFlight";
import type { Volcano } from "../core/volcanoList";
import type { TimeZoneMap } from "../core/timeZoneMap";
import type { DynamicDataLifecycleAttachment } from "../lifecycle/dynamicDataLifecycleHostTypes";

export type LayerId = string;

export type LayerType =
  | "raster"
  | "vector"
  | "points"
  | "tracks"
  | "heatmap"
  | "text"
  | "illumination";

export interface TimeContext {
  now: number;
  deltaMs: number;
  simulated: boolean;
  /**
   * When set (typically once per frame by the app shell), overlay layers reuse this via
   * `getOverlayReadabilityFrameOrCompute` instead of each calling `computeOverlayReadabilityFrameFromTimeMs`.
   * The shell should pass a frame built with scene emissive policy so readability v1.1 can apply.
   */
  overlayReadabilityFrame?: OverlayReadabilityFrame;
  /**
   * When set (typically once per frame by the app shell), eclipse layers reuse
   * this via {@link TimeContext.eclipseFrame} instead of each calling the event service.
   */
  eclipseFrame?: EclipseFrame;
  /**
   * When set (typically once per frame by the app shell), dynamic layers may
   * resolve / select prepared snapshots by product time via the attached read-only seam.
   * Must not trigger acquisition / fetch / store writes from the paint path.
   */
  dynamicDataLifecycle?: DynamicDataLifecycleAttachment;
  /**
   * A clock for movement that says nothing about time, such as that of arrows along the wind: it goes
   * on while the time shown stands still. Null or left out where nothing is to move.
   */
  motionMs?: number | null;
  /** Set by the app shell once the bundled map has loaded, which it does when a layer needs it. */
  timeZoneMap?: TimeZoneMap;
  /** Likewise. */
  earthMaps?: EarthMaps;
  /** Likewise. */
  volcanoes?: readonly Volcano[];
  /** The flight the user looked up, if any. */
  watchedFlight?: WatchedFlight;
  /** All aircraft as they were heard last, while they are asked for. */
  aircraftSnapshot?: AircraftSnapshot;
  /** The catalogue number of the satellite the user clicked, while its card is open. */
  clickedSatellite?: string;
}

export interface LayerState {
  visible: boolean;
  opacity: number;
  data: unknown;
  metadata?: Record<string, unknown>;
}

export type UpdatePolicy =
  | { type: "perFrame" }
  | { type: "interval"; intervalMs: number }
  | { type: "onDemand" };

export interface Layer {
  id: LayerId;
  name: string;
  enabled: boolean;
  zIndex: number;
  type: LayerType;
  updatePolicy: UpdatePolicy;
  getState(time: TimeContext): LayerState;
}
