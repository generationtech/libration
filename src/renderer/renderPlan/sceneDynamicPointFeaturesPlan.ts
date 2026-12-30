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
 * Dynamic point-features (DLC-2) in equirectangular scene space.
 * Placement and disc radii are resolved here; the canvas executor applies path2d/text only.
 */

import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont.ts";
import { IDENTITY_SCENE_CAMERA, sceneCameraHorizontalWorldCopyOffsets, sceneXFromLongitudeDeg, sceneXShiftForWorldCopy, sceneYFromLatitudeDeg, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import {
  arrangeEarthquakeMarkers,
  earthquakeMarkerRadiusPx,
  persistentEarthquakeLabel,
  persistentEarthquakeLabelPoint,
  placeEarthquakeHoverLabel,
} from "../../core/earthquakeMarkerHover";
import type { DynamicPointFeaturesPayload } from "../../layers/dynamicPointFeaturesPayload";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import { featureLabelSizePx, sceneLabelEdge } from "../../config/sceneLabelStyle";
import { paletteRgba } from "../../config/visualPalette";
import type { RenderPath2DItem, RenderPlan, RenderTextItem } from "./renderPlanTypes";
import { circlePath2D } from "./circlePath2D";

/** Seismic events: an open ring sized by magnitude around a solid epicentre, so the land beneath stays visible. */
const SEISMIC_RGB = "240, 116, 78";

export interface DynamicPointFeaturesRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: DynamicPointFeaturesPayload;
}

/**
 * Builds a {@link RenderPlan} for dynamic point features: magnitude-scaled discs + optional labels.
 */
export function buildDynamicPointFeaturesRenderPlan(
  options: DynamicPointFeaturesRenderPlanOptions,
): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (!(w > 0) || !(h > 0)) {
    return { items: [] };
  }
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const frame = options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;

  const layerOp = Math.max(0, Math.min(1, options.layerOpacity));
  const liftScale = options.payload.overlayReadabilityLiftScale01;
  const items: RenderPlan["items"] = [];
  // Drawn after every marker, so no ring crosses a label.
  const labels: RenderTextItem[] = [];
  const labelSize = featureLabelSizePx(w);
  const { labelled, ringed } = arrangeEarthquakeMarkers({
    features: options.payload.features,
    viewportWidthPx: w,
    viewportHeightPx: h,
    labelSizePx: labelSize,
    camera,
    frame,
  });
  const copies = sceneCameraHorizontalWorldCopyOffsets(camera, w);

  for (const feature of options.payload.features) {
    const y = sceneYFromLatitudeDeg(feature.latDeg, h, camera, frame);
    const r = earthquakeMarkerRadiusPx(feature.magnitude, w);
    const baseX = sceneXFromLongitudeDeg(feature.lonDeg, w, camera, frame);

    const v = effectiveOverlayReadabilityLiftVeil01(
      feature.readabilityNightVeil01,
      liftScale,
    );
    const sw = (base: number) => Math.max(base, base * (1 + 0.55 * v));
    const a = (alpha: number) =>
      Math.min(1, alpha * layerOp * (1 + 0.18 * v));

    for (const k of copies) {
      const x = baseX + sceneXShiftForWorldCopy(w, camera, k);
      if (x < -r * 6 || x > w + r * 6) {
        continue;
      }

      const inner: RenderPath2DItem = {
        kind: "path2d",
        pathKind: "path2d",
        path: circlePath2D(x, y, r),
        fill: `rgba(${SEISMIC_RGB}, ${a(0.26)})`,
        stroke: `rgba(${SEISMIC_RGB}, ${a(0.95)})`,
        strokeWidthPx: sw(1.3),
      };
      if (ringed.has(feature.id)) items.push(inner);

      items.push({
        kind: "path2d",
        pathKind: "path2d",
        path: circlePath2D(x, y, Math.max(1.2, r * 0.24)),
        fill: `rgba(${SEISMIC_RGB}, ${a(1)})`,
      });

      const persistentLabel = labelled.has(feature.id)
        ? persistentEarthquakeLabel(feature, camera.scale)
        : undefined;
      if (persistentLabel !== undefined) {
        const text: RenderTextItem = {
          kind: "text",
          ...persistentEarthquakeLabelPoint(x, y, r, labelSize),
          text: persistentLabel,
          fill: paletteRgba("ivory", a(0.9)),
          font: {
            assetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
            displayName: "Renderer default",
            sizePx: labelSize,
            weight: 500,
            style: "normal",
          },
          textAlign: "left",
          textBaseline: "top",
          stroke: sceneLabelEdge(labelSize, a(0.62), sw(1)),
          opacity: layerOp,
        };
        labels.push(text);
        continue;
      }

      const hoverText =
        feature.hoverLabel !== undefined && feature.hoverLabel.trim() !== ""
          ? feature.hoverLabel
          : undefined;
      if (hoverText !== undefined) {
        const placed = placeEarthquakeHoverLabel({
          originX: x,
          originY: y,
          radiusPx: r,
          text: hoverText,
          sizePx: labelSize,
          viewportWidthPx: w,
          viewportHeightPx: h,
        });
        const text: RenderTextItem = {
          kind: "text",
          x: placed.x,
          y: placed.y,
          text: hoverText,
          fill: paletteRgba("ivory", a(0.98)),
          font: {
            assetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
            displayName: "Renderer default",
            sizePx: labelSize,
            weight: 600,
            style: "normal",
          },
          textAlign: placed.textAlign,
          textBaseline: placed.textBaseline,
          stroke: sceneLabelEdge(labelSize, a(0.72), sw(1)),
          opacity: layerOp,
        };
        labels.push(text);
      }
    }
  }

  items.push(...labels);
  return { items };
}
