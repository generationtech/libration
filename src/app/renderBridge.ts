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

import type { SceneCamera } from "../core/sceneCamera";
import { IDENTITY_SCENE_CAMERA } from "../core/sceneCamera";
import type { SceneReferenceFrame } from "../core/sceneReferenceFrame";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../core/sceneReferenceFrame";
import { sceneLayerViewportRectPx } from "../renderer/sceneViewportLayout";
import type {
  FrameContext,
  RenderableLayerState,
  SceneRenderInput,
  SceneVisualContext,
  Viewport,
} from "../renderer/types";

export {
  buildDisplayChromeState,
  lowerLeftReadoutTopPx,
  renderDisplayChrome,
  type DisplayChromeState,
} from "../renderer/displayChrome";

/** The screen the layout is designed for, in CSS pixels. */
const DESIGN_VIEWPORT = { width: 1920, height: 1080 };

/**
 * How much larger than the design screen this one is; never below 1. The layout is computed for
 * the screen divided by this and drawn this much larger, so a wall display shows the same
 * composition as a desk monitor instead of one with tiny text and controls.
 */
export function presentationScaleForSize(widthPx: number, heightPx: number): number {
  const scale = Math.min(widthPx / DESIGN_VIEWPORT.width, heightPx / DESIGN_VIEWPORT.height);
  return Number.isFinite(scale) ? Math.max(1, scale) : 1;
}

/**
 * Viewport for the canvas element's layout box. `width` and `height` are layout pixels: CSS pixels
 * divided by {@link presentationScaleForSize}, which `devicePixelRatio` makes up for.
 */
export function createViewportFromCanvas(canvas: HTMLCanvasElement): Viewport {
  const w = Math.max(1, canvas.clientWidth);
  const h = Math.max(1, canvas.clientHeight);
  const scale = presentationScaleForSize(w, h);
  const dpr =
    typeof window !== "undefined" && window.devicePixelRatio > 0
      ? window.devicePixelRatio
      : 1;
  return { width: w / scale, height: h / scale, devicePixelRatio: dpr * scale };
}

export function buildSceneRenderInput(options: {
  frame: FrameContext;
  viewport: Viewport;
  layers: RenderableLayerState[];
  scene?: SceneVisualContext;
  /**
   * Must match {@link DisplayChromeState.topBand.height} from the same-frame chrome build.
   * Used only to derive {@link SceneRenderInput.sceneLayerViewportPx}; not forwarded on the input.
   */
  topChromeReservedHeightPx?: number;
  /** Runtime scene camera; omitted means identity (2.0.0 full-world). */
  sceneCamera?: SceneCamera;
  /**
   * Runtime scene/map reference frame; omitted means Earth-fixed identity.
   * Not persisted. Not a camera. Production kinds include Moon longitude-lock.
   */
  sceneReferenceFrame?: SceneReferenceFrame;
}): SceneRenderInput {
  const topChromePx = options.topChromeReservedHeightPx ?? 0;
  return {
    frame: options.frame,
    viewport: options.viewport,
    layers: options.layers,
    scene: options.scene ?? {},
    sceneLayerViewportPx: sceneLayerViewportRectPx(options.viewport, topChromePx),
    sceneCamera: options.sceneCamera ?? IDENTITY_SCENE_CAMERA,
    sceneReferenceFrame: options.sceneReferenceFrame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
  };
}
