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

/** Where the aurora may be seen, from the forecast fetched last. */

import { auroraGlow, type AuroraGlow } from "../core/auroraGlow";
import { subsolarPoint } from "../core/subsolarPoint";
import type { WorldGrid } from "../core/worldGrid";
import { mayShowAurora } from "../lifecycle/auroraStatus";
import { getDynamicDataLifecycleAttachment } from "../lifecycle/dynamicDataLifecycleHost";
import type { DynamicSourceId } from "../lifecycle/dynamicSnapshotTypes";
import { AURORA_KIND, type AuroraPayload } from "./auroraPayload";
import type { Layer } from "./types";

export const AURORA_LAYER_ID = "layer.aurora";

/** Dusk moves a quarter of a degree in a minute, less than a pixel of the glow. */
const REDRAW_MS = 60_000;

export type AuroraLayerInput = { sourceId: DynamicSourceId; zIndex: number; opacity: number };

export function createAuroraLayer({ sourceId, zIndex, opacity }: AuroraLayerInput): Layer {
  let kept: { grid: WorldGrid; minute: number; glow: AuroraGlow } | null = null;
  return {
    id: AURORA_LAYER_ID,
    name: "Aurora",
    enabled: true,
    zIndex,
    type: "raster",
    updatePolicy: { type: "perFrame" },
    getState(time) {
      const view = getDynamicDataLifecycleAttachment(time)?.getPreparedScalarGrid(sourceId) ?? null;
      if (view === null || !mayShowAurora(view, time.now)) {
        return { visible: false, opacity, data: null };
      }
      const { grid } = view;
      const minute = Math.floor(time.now / REDRAW_MS);
      if (kept?.grid !== grid || kept.minute !== minute) {
        kept = { grid, minute, glow: auroraGlow(grid, subsolarPoint(minute * REDRAW_MS)) };
      }
      const data: AuroraPayload = { kind: AURORA_KIND, glow: kept.glow };
      return { visible: true, opacity, data };
    },
  };
}
