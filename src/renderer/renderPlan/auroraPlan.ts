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

import {
  sceneDestRectsFromIdentityWorldWrapped,
  type SceneCamera,
} from "../../core/sceneCamera";
import type { SceneReferenceFrame } from "../../core/sceneReferenceFrame";
import type { AuroraPayload } from "../../layers/auroraPayload";
import type { RenderPlan } from "./renderPlanTypes";

/** The glow over every copy of the world in view. */
export function buildAuroraRenderPlan(options: {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera: SceneCamera;
  frame: SceneReferenceFrame;
  layerOpacity: number;
  payload: AuroraPayload;
}): RenderPlan {
  const { viewportWidthPx, viewportHeightPx, camera, frame, layerOpacity, payload } = options;
  const worlds = sceneDestRectsFromIdentityWorldWrapped(
    viewportWidthPx,
    viewportHeightPx,
    camera,
    frame,
  );
  return {
    items: worlds.map(({ x, y, width, height }) => ({
      kind: "rasterPatch",
      x,
      y,
      destWidth: width,
      destHeight: height,
      ...payload.glow,
      alpha: layerOpacity,
      // Light adds to what is under it.
      blend: "screen",
    })),
  };
}
