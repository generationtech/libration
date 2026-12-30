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
 * Compact lunar locus in equirectangular scene space.
 * A line of solar-analemma weight with a restrained lunar stroke, and small marks at the nodes.
 * Wrapped copies keep the figure associated with the Moon near ±180°.
 */

import {
  IDENTITY_SCENE_CAMERA,
  identityYFromCanonicalLatitudeDeg,
  sceneCameraHorizontalWorldCopyOffsets,
  sceneCameraVectorWrapSlopPx,
  sceneXFromIdentityX,
  sceneYFromIdentityY,
  type SceneCamera,
} from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  sceneFrameLongitudeDeg,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import { DEFAULT_LUNAR_LOCUS_STROKE_RGB } from "../../core/lunarLocus";
import { parseCssColorToRgba8888 } from "../../color/contrastForegroundOnCssBackground";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import {
  lunarLocusMoonSizeFromPayload,
  type LunarLocusPayload,
} from "../../layers/lunarLocusPayload";
import type { RenderLineItem, RenderPlan } from "./renderPlanTypes";
import { equirectXFromUnwrappedLon } from "./equirectSeamPath";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont";
import { featureLabelSizePx, sceneLabelEdge } from "../../config/sceneLabelStyle";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { astronomyPathStrokeWidthPx } from "../../core/astronomyOverlayStrokeAppearance";
import { sublunarMarkerRadiusPx } from "../../core/sublunarMarkerAppearance";

const NODE_MARK_RADIUS_EM = 0.42;
const NODE_LABEL_GAP_PX = 4;
/** About the width of a letter, to tell whether a name fits. */
const NODE_LABEL_CHAR_WIDTH_EM = 0.55;

export interface LunarLocusRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: LunarLocusPayload;
}

function longitudeOffsetsForCameraWorldCopies(
  camera: SceneCamera,
  widthPx: number,
): readonly number[] {
  return sceneCameraHorizontalWorldCopyOffsets(
    camera,
    widthPx,
    sceneCameraVectorWrapSlopPx(widthPx),
  ).map((k) => k * 360);
}

function dist2(x0: number, y0: number, x1: number, y1: number): number {
  return Math.hypot(x1 - x0, y1 - y0);
}

/**
 * Move an endpoint that lies inside the Moon disc onto the circle along the segment,
 * slightly inside the visible radius. Fully interior segments are dropped.
 */
function clipSegmentToMoonFootprint(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  r: number,
): { x0: number; y0: number; x1: number; y1: number } | null {
  const d0 = dist2(x0, y0, cx, cy);
  const d1 = dist2(x1, y1, cx, cy);
  if (d0 < r && d1 < r) {
    return null;
  }
  if (d0 >= r && d1 >= r) {
    return { x0, y0, x1, y1 };
  }
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (!(a > 0) || disc < 0) {
    return { x0, y0, x1, y1 };
  }
  const s = Math.sqrt(disc);
  const tA = (-b - s) / (2 * a);
  const tB = (-b + s) / (2 * a);
  const t = tA >= 0 && tA <= 1 ? tA : tB >= 0 && tB <= 1 ? tB : null;
  if (t === null) {
    return { x0, y0, x1, y1 };
  }
  const xi = x0 + t * dx;
  const yi = y0 + t * dy;
  if (d0 < r) {
    return { x0: xi, y0: yi, x1, y1 };
  }
  return { x0, y0, x1: xi, y1: yi };
}

function pushWrappedOpenPolyline(
  items: RenderPlan["items"],
  points: LunarLocusPayload["points"],
  w: number,
  h: number,
  stroke: string,
  strokeWidthPx: number,
  moonRadiusPx: number,
  camera: SceneCamera,
  frame: SceneReferenceFrame,
): void {
  if (points.length < 2) {
    return;
  }
  const n = points.length;
  const moonLon = sceneFrameLongitudeDeg(points[0]!.lonDeg, frame);
  const moonR = moonRadiusPx * 0.75;
  for (const offset of longitudeOffsetsForCameraWorldCopies(camera, w)) {
    const moonX = sceneXFromIdentityX(
      equirectXFromUnwrappedLon(moonLon + offset, w),
      w,
      camera,
    );
    const moonY = sceneYFromIdentityY(
      identityYFromCanonicalLatitudeDeg(points[0]!.latDeg, h, frame),
      h,
      camera,
    );
    const moonOnScreen =
      Number.isFinite(moonX) &&
      Number.isFinite(moonY) &&
      moonX > -moonR * 2 &&
      moonX < w + moonR * 2 &&
      moonY > -moonR * 2 &&
      moonY < h + moonR * 2;
    for (let i = 0; i < n - 1; i += 1) {
      const ix0 = equirectXFromUnwrappedLon(
        sceneFrameLongitudeDeg(points[i]!.lonDeg, frame) + offset,
        w,
      );
      const ix1 = equirectXFromUnwrappedLon(
        sceneFrameLongitudeDeg(points[i + 1]!.lonDeg, frame) + offset,
        w,
      );
      const iy0 = identityYFromCanonicalLatitudeDeg(points[i]!.latDeg, h, frame);
      const iy1 = identityYFromCanonicalLatitudeDeg(points[i + 1]!.latDeg, h, frame);
      if (!Number.isFinite(ix0) || !Number.isFinite(ix1)) {
        continue;
      }
      if (Math.abs(ix1 - ix0) >= w * 0.5) {
        continue;
      }
      const x0 = sceneXFromIdentityX(ix0, w, camera);
      const x1 = sceneXFromIdentityX(ix1, w, camera);
      const y0 = sceneYFromIdentityY(iy0, h, camera);
      const y1 = sceneYFromIdentityY(iy1, h, camera);
      let sx0 = x0;
      let sy0 = y0;
      let sx1 = x1;
      let sy1 = y1;
      if (moonOnScreen) {
        const clipped = clipSegmentToMoonFootprint(x0, y0, x1, y1, moonX, moonY, moonR);
        if (clipped === null) {
          continue;
        }
        sx0 = clipped.x0;
        sy0 = clipped.y0;
        sx1 = clipped.x1;
        sy1 = clipped.y1;
      }
      const bothLeft = sx0 < 0 && sx1 < 0;
      const bothRight = sx0 > w && sx1 > w;
      if (bothLeft || bothRight) {
        continue;
      }
      const line: RenderLineItem = {
        kind: "line",
        x1: sx0,
        y1: sy0,
        x2: sx1,
        y2: sy1,
        stroke,
        strokeWidthPx,
      };
      items.push(line);
    }
  }
}

/** The way the Moon is going: north through the ascending node, south through the descending one. */
function trianglePath(x: number, y: number, r: number, up: boolean): RenderPathDescriptor {
  const tip = up ? -r : r;
  const path = createPathBuilder();
  path.moveTo(x, y + tip);
  path.lineTo(x + r * 0.87, y - tip / 2);
  path.lineTo(x - r * 0.87, y - tip / 2);
  path.closePath();
  return path.build();
}

function pushNodeMarks(
  items: RenderPlan["items"],
  { points, nodes = [], strokeColor = DEFAULT_LUNAR_LOCUS_STROKE_RGB }: LunarLocusPayload,
  w: number,
  h: number,
  opacity: number,
  moonRadiusPx: number,
  camera: SceneCamera,
  frame: SceneReferenceFrame,
): void {
  if (nodes.length === 0) {
    return;
  }
  const project = (p: { latDeg: number; lonDeg: number }, offset: number) => ({
    x: sceneXFromIdentityX(
      equirectXFromUnwrappedLon(sceneFrameLongitudeDeg(p.lonDeg, frame) + offset, w),
      w,
      camera,
    ),
    y: sceneYFromIdentityY(identityYFromCanonicalLatitudeDeg(p.latDeg, h, frame), h, camera),
  });
  const sizePx = featureLabelSizePx(w);
  const r = sizePx * NODE_MARK_RADIUS_EM;
  const easternLonDeg = Math.max(...nodes.map((n) => n.lonDeg));
  for (const offset of longitudeOffsetsForCameraWorldCopies(camera, w)) {
    const moon = project(points[0]!, offset);
    for (const node of nodes) {
      const { x, y } = project(node, offset);
      const isUnderMoon = dist2(x, y, moon.x, moon.y) < moonRadiusPx;
      if (x < -r || x > w + r || y < -r || y > h + r || isUnderMoon) {
        continue;
      }
      items.push(
        createDescriptorPathItem({
          pathDescriptor: trianglePath(x, y, r, node.direction === "ascending"),
          fill: strokeRgba(strokeColor, 0.95 * opacity),
          stroke: `rgba(8, 12, 20, ${0.7 * opacity})`,
          strokeWidthPx: 1,
        }),
      );
      const text =
        (node.direction === "ascending" ? "Ascending node" : "Descending node") +
        (node.eclipse === null ? "" : ` · ${node.eclipse} eclipse`);
      // Outward from the figure, unless the name would leave the view.
      const room = r + NODE_LABEL_GAP_PX + text.length * sizePx * NODE_LABEL_CHAR_WIDTH_EM;
      const outward = node.lonDeg === easternLonDeg ? 1 : -1;
      const side = x + outward * room < 0 || x + outward * room > w ? -outward : outward;
      items.push({
        kind: "text",
        x: x + side * (r + NODE_LABEL_GAP_PX),
        y,
        text,
        fill: strokeRgba(strokeColor, 0.9 * opacity),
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
}

function strokeRgba(css: string, alpha: number): string {
  const px = parseCssColorToRgba8888(css);
  if (!px) {
    return `rgba(197, 212, 232, ${alpha})`;
  }
  return `rgba(${px.r}, ${px.g}, ${px.b}, ${alpha})`;
}

/**
 * Builds a {@link RenderPlan} for the lunar locus: an open one-cycle line and its node marks.
 * Stroke width matches the solar analemma construction; color is lunar, not solar-warm.
 * The two cycle ends terminate inside the Moon glyph footprint (presentation trim).
 */
export function buildLunarLocusRenderPlan(options: LunarLocusRenderPlanOptions): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (!(w > 0) || !(h > 0)) {
    return { items: [] };
  }
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const frame = options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME;
  const op = Math.max(0, Math.min(1, options.layerOpacity));
  if (op <= 0) {
    return { items: [] };
  }
  const veil = effectiveOverlayReadabilityLiftVeil01(
    options.payload.readability?.nightVeil01,
    options.payload.readability?.overlayReadabilityLiftScale01,
  );
  const baseStrokeA = 0.5 * op;
  const strokeA = Math.min(0.92 * op, baseStrokeA + 0.32 * veil * op);
  const strokeW = astronomyPathStrokeWidthPx(veil, options.payload.strokeThickness);
  const stroke = strokeRgba(options.payload.strokeColor ?? DEFAULT_LUNAR_LOCUS_STROKE_RGB, strokeA);
  const moonRadiusPx = sublunarMarkerRadiusPx(w, lunarLocusMoonSizeFromPayload(options.payload));
  const items: RenderPlan["items"] = [];
  pushWrappedOpenPolyline(
    items,
    options.payload.points,
    w,
    h,
    stroke,
    strokeW,
    moonRadiusPx,
    camera,
    frame,
  );
  pushNodeMarks(items, options.payload, w, h, op, moonRadiusPx, camera, frame);
  return { items };
}
