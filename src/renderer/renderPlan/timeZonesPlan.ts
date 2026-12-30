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

/** Time zone borders in equirectangular scene space, with the clock of each zone. */

import { parseCssColorToRgba8888 } from "../../color/contrastForegroundOnCssBackground";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont";
import { featureLabelSizePx, sceneLabelEdge } from "../../config/sceneLabelStyle";
import { astronomyPathStrokeWidthPx } from "../../core/astronomyOverlayStrokeAppearance";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import type { TimeZoneMapLine } from "../../core/timeZoneMap";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import type { MapAreaLabel, TimeZonesPayload } from "../../layers/timeZonesPayload";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPlan, RenderTextItem } from "./renderPlanTypes";
import { addMapLines, createMapScreen, type MapScreen } from "./timeZoneMapPaths";

const BORDER_ALPHA = 0.7;
/** Coasts and bands at sea are many and matter less. */
const SEA_EDGE_ALPHA = 0.3;
const SEA_EDGE_WIDTH = 0.7;
/** A dark edge keeps the lines apart from pale ground. */
const CASING_WIDTH_PX = 1.8;
const CASING_ALPHA = 0.45;
const LABEL_ALPHA = 0.9;
const CREDIT_ALPHA = 0.6;
const CREDIT_MARGIN_PX = 8;
/** Width of a character, in multiples of the text size. */
const CHARACTER_EM = 0.56;
/** Zones with the same clock lie side by side. One label does for all of them this near, in multiples of its size. */
const SAME_LABEL_GAP_EM = 11;
/** A band at sea is labelled once from top to bottom of the view, so that the labels make a row. */
const SEA_LABEL_GAP_OF_HEIGHT = 0.9;

export interface TimeZonesRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: TimeZonesPayload;
}

export function buildTimeZonesRenderPlan(options: TimeZonesRenderPlanOptions): RenderPlan {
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
  const rgb = parseCssColorToRgba8888(payload.presentation.strokeColor) ?? { r: 245, g: 239, b: 223 };
  const color = (alpha: number) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * opacity})`;
  const veil = effectiveOverlayReadabilityLiftVeil01(
    payload.readability?.nightVeil01,
    payload.readability?.overlayReadabilityLiftScale01,
  );
  const widthPx = astronomyPathStrokeWidthPx(veil, payload.presentation.strokeThickness);

  const items: RenderPlan["items"] = [];
  const stroke = (lines: readonly TimeZoneMapLine[], alpha: number, strokeWidthPx: number) => {
    const path = createPathBuilder();
    addMapLines(path, lines, screen, h);
    const pathDescriptor = path.build();
    if (pathDescriptor.commands.length > 0) {
      items.push(
        createDescriptorPathItem({
          pathDescriptor,
          stroke: `rgba(8, 12, 20, ${alpha * CASING_ALPHA * opacity})`,
          strokeWidthPx: strokeWidthPx + CASING_WIDTH_PX,
        }),
        createDescriptorPathItem({ pathDescriptor, stroke: color(alpha), strokeWidthPx }),
      );
    }
  };
  stroke(payload.seaEdges, SEA_EDGE_ALPHA, widthPx * SEA_EDGE_WIDTH);
  stroke(payload.borders, BORDER_ALPHA, widthPx);

  const sizePx = featureLabelSizePx(w);
  const text = (
    at: { x: number; y: number },
    content: string,
    alpha: number,
    textSizePx: number,
  ): RenderTextItem => ({
    kind: "text",
    ...at,
    text: content,
    fill: color(alpha),
    font: {
      assetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      displayName: "Renderer default",
      sizePx: textSizePx,
      weight: 500,
      style: "normal",
    },
    textAlign: "center",
    textBaseline: "middle",
    stroke: sceneLabelEdge(textSizePx, 0.62 * opacity),
  });
  for (const { x, y, text: content } of placeAreaLabels(payload.labels, screen, w, h, sizePx)) {
    items.push(text({ x, y }, content, LABEL_ALPHA, sizePx));
  }
  items.push({
    ...text(
      { x: w - CREDIT_MARGIN_PX, y: CREDIT_MARGIN_PX },
      payload.credit,
      CREDIT_ALPHA,
      sizePx * 0.8,
    ),
    textAlign: "right",
    textBaseline: "top",
  });
  return { items };
}

/** The labels that fit in what they are about, wholly in view, each clear of the ones before it. */
export function placeAreaLabels(
  labels: readonly MapAreaLabel[],
  screen: MapScreen,
  widthPx: number,
  heightPx: number,
  sizePx: number,
): { x: number; y: number; text: string }[] {
  const placed: { x: number; y: number; text: string; atSea: boolean; halfWidth: number }[] =
    [];
  for (const { lonDeg, latDeg, radiusDeg, text, atSea } of labels) {
    const halfWidth = (text.length * CHARACTER_EM * sizePx) / 2;
    const y = screen.y(latDeg);
    if (halfWidth > radiusDeg * screen.pxPerDeg || y < sizePx || y > heightPx - sizePx) {
      continue;
    }
    for (const shift of screen.copies(lonDeg, lonDeg)) {
      const x = screen.x(lonDeg) + shift;
      const isInView = x >= halfWidth && x <= widthPx - halfWidth;
      const isClear = placed.every((other) =>
        other.text === text && other.atSea === atSea
          ? Math.hypot(other.x - x, other.y - y) >
            (atSea ? SEA_LABEL_GAP_OF_HEIGHT * heightPx : SAME_LABEL_GAP_EM * sizePx)
          : Math.abs(other.x - x) > other.halfWidth + halfWidth + sizePx / 2 ||
            Math.abs(other.y - y) > sizePx * 1.4,
      );
      if (isInView && isClear) {
        placed.push({ x, y, text, atSea, halfWidth });
      }
    }
  }
  return placed;
}
