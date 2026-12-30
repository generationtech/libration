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
 * Reference/custom city pins in equirectangular scene space: placement, radii, typography,
 * label mode, and draw order are resolved here; {@link executeRenderPlanOnCanvas} applies
 * path2d and text items only.
 */

import { IDENTITY_SCENE_CAMERA, sceneCameraHorizontalWorldCopyOffsets, sceneXFromLongitudeDeg, sceneXShiftForWorldCopy, sceneYFromLatitudeDeg, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont.ts";
import { cityPinDiscRadiusPx, type CityPinsPayload } from "../../layers/cityPinsPayload";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { placeNameSizePx, sceneLabelEdge } from "../../config/sceneLabelStyle";
import { paletteRgba } from "../../config/visualPalette";
import type { RenderPath2DItem, RenderPlan, RenderTextItem } from "./renderPlanTypes";
import { circlePath2D } from "./circlePath2D";

export interface CityPinsRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: CityPinsPayload;
}

/**
 * Builds a {@link RenderPlan} for the city-pins layer: a small ivory dot with an ink edge,
 * then optional stroked+filled labels (name, optional local time).
 */
export function buildCityPinsRenderPlan(options: CityPinsRenderPlanOptions): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (!(w > 0) || !(h > 0)) {
    return { items: [] };
  }
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const frame = options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;

  const layerOp = options.layerOpacity;
  const { showLabels, labelMode, scale, cities, cityNameFontAssetId, dateTimeFontAssetId } =
    options.payload;
  const liftScale = options.payload.overlayReadabilityLiftScale01;

  const cityNameDisplayName =
    cityNameFontAssetId === PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID
      ? "Renderer default"
      : defaultFontAssetRegistry.requireById(cityNameFontAssetId).displayName;
  const dateTimeDisplayName =
    dateTimeFontAssetId === PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID
      ? "Renderer default"
      : defaultFontAssetRegistry.requireById(dateTimeFontAssetId).displayName;
  const scaleFactor =
    scale === "small" ? 0.82 : scale === "large" ? 1.22 : 1;

  const nameSize =
    scaleFactor * placeNameSizePx(w);
  const timeSize =
    nameSize * 0.86;
  const lineGap = Math.max(1, nameSize * 0.12);

  const items: RenderPlan["items"] = [];
  const copies = sceneCameraHorizontalWorldCopyOffsets(camera, w);

  for (const city of cities) {
    const y = sceneYFromLatitudeDeg(city.latDeg, h, camera, frame);
    const r = cityPinDiscRadiusPx(w, scale);
    const baseX = sceneXFromLongitudeDeg(city.lonDeg, w, camera, frame);

    const v = effectiveOverlayReadabilityLiftVeil01(city.readabilityNightVeil01, liftScale);
    const lift = 1 + 0.65 * v;
    const a = (alpha: number) => Math.min(1, alpha * (1 + 0.22 * v));

    for (const k of copies) {
      const x = baseX + sceneXShiftForWorldCopy(w, camera, k);
      if (x < -r * 8 || x > w + r * 8) {
        continue;
      }

    const inner: RenderPath2DItem = {
      kind: "path2d",
      pathKind: "path2d",
      path: circlePath2D(x, y, r),
      fill: paletteRgba("ivory", a(0.96)),
      stroke: paletteRgba("inkDeep", a(0.7)),
      strokeWidthPx: 1.4 * lift,
    };
    items.push(inner);

    if (!showLabels) {
      continue;
    }

    const showTimeLine =
      labelMode === "cityAndTime" && city.localTimeLabel.length > 0;
    const lx = x + r + 6 * scaleFactor;
    const blockH = showTimeLine ? nameSize + lineGap + timeSize : nameSize;
    let textY = y - blockH / 2;

    const nameText: RenderTextItem = {
      kind: "text",
      x: lx,
      y: textY,
      text: city.name,
      fill: paletteRgba("ivory", a(0.94)),
      font: {
        assetId: cityNameFontAssetId,
        displayName: cityNameDisplayName,
        sizePx: nameSize,
        weight: 500,
        style: "normal",
      },
      textAlign: "left",
      textBaseline: "top",
      stroke: sceneLabelEdge(nameSize, a(0.62), lift),
      opacity: layerOp,
    };
    items.push(nameText);

    if (showTimeLine) {
      textY += nameSize + lineGap;
      items.push({
        kind: "text",
        x: lx,
        y: textY,
        text: city.localTimeLabel,
        fill: paletteRgba("ivory", a(0.72)),
        font: {
          assetId: dateTimeFontAssetId,
          displayName: dateTimeDisplayName,
          sizePx: timeSize,
          weight: 400,
          style: "normal",
        },
        textAlign: "left",
        textBaseline: "top",
        stroke: sceneLabelEdge(timeSize, a(0.62), lift),
        opacity: layerOp,
      });
    }
    }
  }

  return { items };
}
