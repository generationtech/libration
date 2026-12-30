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

/**
 * Render-plan builder: equirectangular latitude/longitude grid overlay (scene/map space).
 * Visibility, stroke hierarchy (prime meridian / equator vs minor lines), and geometry are resolved here;
 * {@link executeRenderPlanOnCanvas} applies line items only.
 */

import {
  IDENTITY_SCENE_CAMERA,
  sceneCameraHorizontalWorldCopyOffsets,
  sceneXFromIdentityX,
  sceneXFromLongitudeDeg,
  sceneXShiftForWorldCopy,
  sceneYFromLatitudeDeg,
  type SceneCamera,
} from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import {
  type OverlayReadabilityHints,
  effectiveOverlayReadabilityLiftVeil01,
} from "../../layers/overlayReadabilityHints";
import {
  meridianLongitudesDegForEquirectGrid,
  parallelLatitudesDegForEquirectGrid,
} from "../../core/equirectangularGridSampling";
import type { RenderLineItem, RenderPlan } from "./renderPlanTypes";

/**
 * How many parts a step of the grid is split into, from each zoom up. For 30° steps that is 10°
 * and then 5°. Every line of one grid is also in the next, so zooming adds lines and moves none.
 */
const GRID_SPLITS: readonly { fromZoom: number; parts: number }[] = [
  { fromZoom: 6, parts: 6 },
  { fromZoom: 3, parts: 3 },
];

export interface EquirectangularGridOverlayPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  /** Step of the unzoomed grid. */
  meridianStepDeg: number;
  parallelStepDeg: number;
  /** Same factor baked into RGBA alphas as legacy grid draw (layer opacity). */
  layerOpacity: number;
  /** Optional terminator-aware legibility (upstream). */
  readability?: OverlayReadabilityHints | null;
}

/**
 * Builds vertical meridian strokes then horizontal parallel strokes, matching legacy painter order.
 */
export function buildEquirectangularGridOverlayRenderPlan(
  options: EquirectangularGridOverlayPlanOptions,
): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (w <= 0 || h <= 0) {
    return { items: [] };
  }
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const frame = options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;

  const op = options.layerOpacity;
  const veil = effectiveOverlayReadabilityLiftVeil01(
    options.readability?.nightVeil01,
    options.readability?.overlayReadabilityLiftScale01,
  );
  const minorA = (0.07 + 0.06 * veil) * op;
  const majorA = (0.16 + 0.08 * veil) * op;

  const lineMinor = `rgba(220, 230, 255, ${minorA})`;
  const lineMajor = `rgba(235, 242, 255, ${majorA})`;
  const parts = GRID_SPLITS.find(({ fromZoom }) => camera.scale >= fromZoom)?.parts ?? 1;
  // Among finer lines, those of the unzoomed grid stand out a little.
  const lineUnzoomed =
    parts > 1 ? `rgba(228, 236, 255, ${(minorA + majorA) / 2})` : lineMinor;
  const strokeAt = (deg: number, stepDeg: number) =>
    deg === 0 ? lineMajor : deg % stepDeg === 0 ? lineUnzoomed : lineMinor;

  const items: RenderLineItem[] = [];
  const copies = sceneCameraHorizontalWorldCopyOffsets(camera, w);
  const yNorth = sceneYFromLatitudeDeg(90, h, camera, frame);
  const ySouth = sceneYFromLatitudeDeg(-90, h, camera, frame);

  for (const lon of meridianLongitudesDegForEquirectGrid(options.meridianStepDeg / parts)) {
    const baseX = sceneXFromLongitudeDeg(lon, w, camera, frame);
    for (const k of copies) {
      const x = baseX + sceneXShiftForWorldCopy(w, camera, k);
      items.push({
        kind: "line",
        x1: x,
        y1: yNorth,
        x2: x,
        y2: ySouth,
        stroke: strokeAt(lon, options.meridianStepDeg),
        strokeWidthPx: 1,
      });
    }
  }

  for (const lat of parallelLatitudesDegForEquirectGrid(options.parallelStepDeg / parts)) {
    const y = sceneYFromLatitudeDeg(lat, h, camera, frame);
    for (const k of copies) {
      items.push({
        kind: "line",
        x1: sceneXFromIdentityX(k * w, w, camera),
        y1: y,
        x2: sceneXFromIdentityX((k + 1) * w, w, camera),
        y2: y,
        stroke: strokeAt(lat, options.parallelStepDeg),
        strokeWidthPx: 1,
      });
    }
  }

  return { items };
}
