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
 * The lunar horizon in equirectangular scene space: a line with its two halves named, over a tint
 * where the Moon is up in a dark sky.
 */

import { parseCssColorToRgba8888 } from "../../color/contrastForegroundOnCssBackground";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont";
import { featureLabelSizePx, sceneLabelEdge } from "../../config/sceneLabelStyle";
import { astronomyPathStrokeWidthPx } from "../../core/astronomyOverlayStrokeAppearance";
import type { LatLonDeg, SphericalArea } from "../../core/lunarHorizon";
import {
  IDENTITY_SCENE_CAMERA,
  identityYFromCanonicalLatitudeDeg,
  sceneXFromIdentityX,
  sceneYFromIdentityY,
  type SceneCamera,
} from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  sceneFrameLongitudeDeg,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import type { LunarHorizonPayload } from "../../layers/lunarHorizonPayload";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import { equirectXFromUnwrappedLon } from "./equirectSeamPath";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPlan } from "./renderPlanTypes";

const LINE_ALPHA = 0.62;
const TINT_ALPHA = 0.1;
const LABEL_ALPHA = 0.9;
const LABEL_GAP_PX = 7;
/** Room a name needs, in multiples of its size. */
const LABEL_MAX_WIDTH_EM = 5;

export interface LunarHorizonRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: LunarHorizonPayload;
}

type ScreenPoint = { readonly x: number; readonly y: number };

export function buildLunarHorizonRenderPlan(options: LunarHorizonRenderPlanOptions): RenderPlan {
  const { viewportWidthPx: w, viewportHeightPx: h, payload } = options;
  const opacity = Math.max(0, Math.min(1, options.layerOpacity));
  if (!(w > 0) || !(h > 0) || opacity <= 0) {
    return { items: [] };
  }
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const frame = options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;
  const rgb = parseCssColorToRgba8888(payload.presentation.strokeColor) ?? { r: 197, g: 212, b: 232 };
  const color = (alpha: number) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * opacity})`;

  /** Points on screen, `turns` world widths along. The run stays whole: only its start is put in the frame. */
  const project = (points: readonly LatLonDeg[], turns: number): ScreenPoint[] => {
    const lon0 = points[0]!.lonDeg;
    const sceneLon0 = sceneFrameLongitudeDeg(lon0, frame) + turns * 360;
    return points.map((p) => ({
      x: sceneXFromIdentityX(equirectXFromUnwrappedLon(sceneLon0 + p.lonDeg - lon0, w), w, camera),
      y: sceneYFromIdentityY(identityYFromCanonicalLatitudeDeg(p.latDeg, h, frame), h, camera),
    }));
  };
  /** Every copy of a run of points that reaches into the view, west to east. */
  const visibleCopies = (points: readonly LatLonDeg[]): ScreenPoint[][] => {
    const base = project(points, 0);
    const period = sceneXFromIdentityX(w, w, camera) - sceneXFromIdentityX(0, w, camera);
    const xs = base.map((p) => p.x);
    const from = Math.ceil(-Math.max(...xs) / period);
    const to = Math.floor((w - Math.min(...xs)) / period);
    const out: ScreenPoint[][] = [];
    for (let k = from; k <= to; k += 1) {
      out.push(base.map((p) => ({ x: p.x + k * period, y: p.y })));
    }
    return out;
  };

  const items: RenderPlan["items"] = [];

  if (payload.moonlitArea) {
    const poleY = (lat: number) =>
      sceneYFromIdentityY(identityYFromCanonicalLatitudeDeg(lat, h, frame), h, camera);
    const path = createPathBuilder();
    for (const outline of areaOutlines(payload.moonlitArea, visibleCopies, poleY)) {
      outline.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
      path.closePath();
    }
    const pathDescriptor = path.build();
    if (pathDescriptor.commands.length > 0) {
      items.push(createDescriptorPathItem({ pathDescriptor, fill: color(TINT_ALPHA) }));
    }
  }

  const halves = [
    { name: "Moonrise", copies: visibleCopies(payload.curves.moonrise), side: 1 },
    { name: "Moonset", copies: visibleCopies(payload.curves.moonset), side: -1 },
  ] as const;

  const line = createPathBuilder();
  for (const { copies } of halves) {
    for (const points of copies) {
      points.forEach((p, i) => (i === 0 ? line.moveTo(p.x, p.y) : line.lineTo(p.x, p.y)));
    }
  }
  const lineDescriptor = line.build();
  if (lineDescriptor.commands.length > 0) {
    const veil = effectiveOverlayReadabilityLiftVeil01(
      payload.readability?.nightVeil01,
      payload.readability?.overlayReadabilityLiftScale01,
    );
    items.push(
      createDescriptorPathItem({
        pathDescriptor: lineDescriptor,
        stroke: color(LINE_ALPHA),
        strokeWidthPx: astronomyPathStrokeWidthPx(veil, payload.presentation.strokeThickness),
      }),
    );
  }

  const sizePx = featureLabelSizePx(w);
  const roomPx = LABEL_GAP_PX + sizePx * LABEL_MAX_WIDTH_EM;
  const fits = (side: 1 | -1) => (p: ScreenPoint) => {
    const end = p.x + side * roomPx;
    return Math.min(p.x, end) >= 0 && Math.max(p.x, end) <= w && p.y >= sizePx && p.y <= h - sizePx;
  };
  for (const { name, copies, side } of halves) {
    // Just above the middle, where the equator's grid line would run through the name.
    for (const at of labelAnchors(copies, h / 2 - sizePx, fits(side))) {
      // On the side where the Moon is up.
      items.push({
        kind: "text",
        x: at.x + side * LABEL_GAP_PX,
        y: at.y,
        text: name,
        fill: color(LABEL_ALPHA),
        font: {
          assetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
          displayName: "Renderer default",
          sizePx,
          weight: 500,
          style: "normal",
        },
        textAlign: side > 0 ? "left" : "right",
        textBaseline: "middle",
        stroke: sceneLabelEdge(sizePx, 0.62 * opacity),
      });
    }
  }
  return { items };
}

/**
 * Closed outlines that fill an area. Around a pole the ring has no inside on a flat map, so the
 * copies are joined into one run across the view and closed along the pole; joining them leaves no
 * seam between copies.
 */
function areaOutlines(
  area: SphericalArea,
  visibleCopies: (points: readonly LatLonDeg[]) => ScreenPoint[][],
  poleY: (latDeg: number) => number,
): ScreenPoint[][] {
  if (area.pole === null) {
    return visibleCopies(area.ring);
  }
  const start = area.ring[0]!;
  const turn = area.pole === "north" ? -360 : 360;
  const copies = visibleCopies([...area.ring, { latDeg: start.latDeg, lonDeg: start.lonDeg + turn }]);
  const run = (area.pole === "north" ? copies.reverse() : copies).flat();
  if (run.length === 0) {
    return [];
  }
  const y = poleY(area.pole === "north" ? 90 : -90);
  return [[...run, { x: run[run.length - 1]!.x, y }, { x: run[0]!.x, y }]];
}

/**
 * Where to name a half of the line: wherever a copy crosses `y` with room for the name beside it. When
 * none does, as when zoomed in near a pole, the one visible point nearest to that height.
 */
function labelAnchors(
  copies: readonly (readonly ScreenPoint[])[],
  y: number,
  fits: (p: ScreenPoint) => boolean,
): ScreenPoint[] {
  const crossings: ScreenPoint[] = [];
  let nearest: ScreenPoint | null = null;
  for (const points of copies) {
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i]!;
      const previous = points[i - 1];
      if (previous && previous.y <= y !== p.y <= y) {
        const t = (y - previous.y) / (p.y - previous.y);
        const crossing = { x: previous.x + t * (p.x - previous.x), y };
        if (fits(crossing)) {
          crossings.push(crossing);
        }
      }
      if (fits(p) && (nearest === null || Math.abs(p.y - y) < Math.abs(nearest.y - y))) {
        nearest = p;
      }
    }
  }
  return crossings.length > 0 || nearest === null ? crossings : [nearest];
}
