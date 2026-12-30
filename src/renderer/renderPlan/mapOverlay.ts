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

/** What every plan for lines and labels on the map starts from. */

import { featureLabelSizePx } from "../../config/sceneLabelStyle";
import {
  type AstronomyPathThicknessId,
  DEFAULT_ASTRONOMY_PATH_THICKNESS,
  astronomyPathStrokeWidthPx,
} from "../../core/astronomyOverlayStrokeAppearance";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import {
  type OverlayReadabilityHints,
  effectiveOverlayReadabilityLiftVeil01,
} from "../../layers/overlayReadabilityHints";
import { createMapScreen, type MapScreen } from "./mapPaths";

export type MapOverlayPayload = {
  /** Layers without lines have no thickness. */
  presentation: { readonly strokeThickness: AstronomyPathThicknessId } | object;
  readability?: OverlayReadabilityHints;
};

export interface MapOverlayOptions<P extends MapOverlayPayload> {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: P;
}

export type MapOverlay = {
  readonly w: number;
  readonly h: number;
  /** Of the layer, above 0 to 1. */
  readonly opacity: number;
  readonly screen: MapScreen;
  /** Of a line of normal weight. */
  readonly widthPx: number;
  readonly labelSizePx: number;
};

/** Null when there is nothing to draw on or with. */
export function openMapOverlay(options: MapOverlayOptions<MapOverlayPayload>): MapOverlay | null {
  const { viewportWidthPx: w, viewportHeightPx: h, payload } = options;
  const opacity = Math.max(0, Math.min(1, options.layerOpacity));
  if (!(w > 0) || !(h > 0) || opacity <= 0) {
    return null;
  }
  const veil = effectiveOverlayReadabilityLiftVeil01(
    payload.readability?.nightVeil01,
    payload.readability?.overlayReadabilityLiftScale01,
  );
  return {
    w,
    h,
    opacity,
    screen: createMapScreen(
      w,
      h,
      options.camera ?? IDENTITY_SCENE_CAMERA,
      options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
    ),
    widthPx: astronomyPathStrokeWidthPx(
      veil,
      "strokeThickness" in payload.presentation
        ? payload.presentation.strokeThickness
        : DEFAULT_ASTRONOMY_PATH_THICKNESS,
    ),
    labelSizePx: featureLabelSizePx(w),
  };
}
