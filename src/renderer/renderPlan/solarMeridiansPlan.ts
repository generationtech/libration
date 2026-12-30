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

/** Solar noon and midnight in equirectangular scene space: two lines from pole to pole, with names. */

import { featureLabelSizePx } from "../../config/sceneLabelStyle";
import { astronomyPathStrokeWidthPx } from "../../core/astronomyOverlayStrokeAppearance";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import type { SolarMeridiansPayload } from "../../layers/solarMeridiansPayload";
import { createPathBuilder } from "./pathBuilder";
import type { RenderPlan } from "./renderPlanTypes";
import {
  casedStrokeItems,
  createMapInk,
  mapTextItem,
  MAP_LABEL_CHARACTER_EM,
} from "./timeZoneMapItems";
import { createMapScreen } from "./timeZoneMapPaths";

const NOON_ALPHA = 0.75;
const MIDNIGHT_ALPHA = 0.5;
const NAME_ALPHA = 0.9;
/** Where the names stand, from the top of the map: above the names of dates and of most places. */
const NAMES_AT_HEIGHT = 0.07;

export interface SolarMeridiansRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: SolarMeridiansPayload;
}

export function buildSolarMeridiansRenderPlan(options: SolarMeridiansRenderPlanOptions): RenderPlan {
  const { viewportWidthPx: w, viewportHeightPx: h, payload } = options;
  const opacity = Math.max(0, Math.min(1, options.layerOpacity));
  if (!(w > 0) || !(h > 0) || opacity <= 0) {
    return { items: [] };
  }
  const screen = createMapScreen(
    w,
    h,
    options.camera ?? IDENTITY_SCENE_CAMERA,
    options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
  );
  const ink = createMapInk(payload.presentation.strokeColor, opacity);
  const veil = effectiveOverlayReadabilityLiftVeil01(
    payload.readability?.nightVeil01,
    payload.readability?.overlayReadabilityLiftScale01,
  );
  const widthPx = astronomyPathStrokeWidthPx(veil, payload.presentation.strokeThickness);
  const sizePx = featureLabelSizePx(w);
  const gapPx = sizePx * 0.7;
  const top = Math.max(0, screen.y(90));
  const bottom = Math.min(h, screen.y(-90));

  const items: RenderPlan["items"] = [];
  const meridians = [
    { name: "Solar noon", lonDeg: payload.noonLonDeg, alpha: NOON_ALPHA },
    { name: "Solar midnight", lonDeg: payload.midnightLonDeg, alpha: MIDNIGHT_ALPHA },
  ];
  for (const { name, lonDeg, alpha } of meridians) {
    const xs = screen.copies(lonDeg, lonDeg).map((shift) => screen.x(lonDeg) + shift);
    const path = createPathBuilder();
    for (const x of xs) {
      path.moveTo(x, top);
      path.lineTo(x, bottom);
    }
    items.push(...casedStrokeItems(path.build(), { ink, alpha, widthPx, opacity }));
    if (payload.presentation.showNames) {
      const namePx = gapPx + name.length * MAP_LABEL_CHARACTER_EM * sizePx;
      for (const x of xs) {
        const isOnRight = x + namePx <= w;
        const at = { x: isOnRight ? x + gapPx : x - gapPx, y: h * NAMES_AT_HEIGHT };
        items.push(
          mapTextItem(at, name, {
            fill: ink(NAME_ALPHA),
            sizePx,
            opacity,
            align: isOnRight ? "left" : "right",
          }),
        );
      }
    }
  }
  return { items };
}
