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
  type BaseMapPresentationConfig,
  baseMapPresentationToCssFilterString,
} from "../../config/baseMapPresentation";
import { IDENTITY_SCENE_CAMERA, sceneDestRectsFromIdentityWorldWrapped, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import { mergeCssFilterParts, overlayReadabilityCssFilterAppend } from "../../core/overlayReadabilityRasterFilter";
import {
  detailTileSrc,
  detailWorldHeightPx,
  detailWorldWidthPx,
  type RasterDetail,
} from "../../core/rasterDetail";
import type { RenderImageBlitItem, RenderPlan } from "./renderPlanTypes";

/**
 * Detail tiles replace the ordinary image once the world is drawn at this share of their full
 * size. For the bundled tiles that is 1.25 times the ordinary image's width: before that the
 * extra pixels would not show, and a view would need far more tiles.
 */
const DETAIL_FROM_DRAWN_SHARE = 0.625;

type Rect = { x: number; y: number; width: number; height: number };

/** The tiles that reach into the viewport, each with the neighbouring pixels it carries. */
function visibleDetailTiles(
  detail: RasterDetail,
  world: Rect,
  viewportWidthPx: number,
  viewportHeightPx: number,
): (Rect & { src: string })[] {
  const worldHeightPx = detailWorldHeightPx(detail);
  const scaleX = world.width / detailWorldWidthPx(detail);
  const scaleY = world.height / worldHeightPx;
  const tiles: (Rect & { src: string })[] = [];
  for (let row = 0; row < detail.rows; row++) {
    const top = Math.max(0, row * detail.tilePx - detail.marginPx);
    const bottom = Math.min(worldHeightPx, (row + 1) * detail.tilePx + detail.marginPx);
    const y = world.y + top * scaleY;
    const height = (bottom - top) * scaleY;
    if (y >= viewportHeightPx || y + height <= 0) {
      continue;
    }
    for (let column = 0; column < detail.columns; column++) {
      const x = world.x + (column * detail.tilePx - detail.marginPx) * scaleX;
      const width = (detail.tilePx + 2 * detail.marginPx) * scaleX;
      if (x < viewportWidthPx && x + width > 0) {
        tiles.push({ src: detailTileSrc(detail, column, row), x, y, width, height });
      }
    }
  }
  return tiles;
}

/**
 * Full-viewport equirectangular base map: placement and coverage are resolved here;
 * {@link executeRenderPlanOnCanvas} performs mechanical {@link imageBlit} once the backend
 * resolves the image.
 */
export function buildBaseRasterMapRenderPlan(options: {
  src: string;
  /** Finer tiles of the same picture. They go over the whole image, which shows until they load. */
  detail?: RasterDetail;
  devicePixelRatio?: number;
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  /** Family-level display tuning; same for every concrete month URL in a month-aware family. */
  presentation?: BaseMapPresentationConfig;
  /**
   * Optional derived solar night veil (0–1), aligned with planetary illumination; merged into
   * `cssFilter` for static overlay legibility on the night side.
   */
  readabilityNightVeil01?: number;
  /** Substrate-aware attenuation of readability css lift (0.35–1); defaults to 1. */
  overlayReadabilityLiftScale01?: number;
}): RenderPlan {
  const w = options.viewportWidthPx;
  const h = options.viewportHeightPx;
  if (w <= 0 || h <= 0) {
    return { items: [] };
  }
  const dests = sceneDestRectsFromIdentityWorldWrapped(
    w,
    h,
    options.camera ?? IDENTITY_SCENE_CAMERA,
    options.frame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
  );
  const pres = options.presentation;
  const presFilter =
    pres !== undefined ? baseMapPresentationToCssFilterString(pres) : undefined;
  const readFilter = overlayReadabilityCssFilterAppend(options.readabilityNightVeil01 ?? 0, {
    liftScale01: options.overlayReadabilityLiftScale01,
  });
  const cssFilter = mergeCssFilterParts(presFilter, readFilter);
  const gamma = pres !== undefined && pres.gamma !== 1 ? pres.gamma : undefined;
  const blit = (src: string, { x, y, width, height }: Rect): RenderImageBlitItem => ({
    kind: "imageBlit",
    src,
    x,
    y,
    width,
    height,
    ...(cssFilter !== undefined ? { cssFilter } : {}),
    ...(gamma !== undefined ? { gamma } : {}),
  });
  const items = dests.map((dest) => blit(options.src, dest));
  const { detail } = options;
  const drawnWorldWidthPx = dests[0]!.width * (options.devicePixelRatio ?? 1);
  if (detail && drawnWorldWidthPx >= detailWorldWidthPx(detail) * DETAIL_FROM_DRAWN_SHARE) {
    for (const dest of dests) {
      for (const tile of visibleDetailTiles(detail, dest, w, h)) {
        items.push(blit(tile.src, tile));
      }
    }
  }
  return { items };
}
