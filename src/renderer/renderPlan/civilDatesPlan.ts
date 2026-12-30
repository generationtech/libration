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

/** Dates in equirectangular scene space: the date line, midnight by the clock, and a name on each side. */

import { featureLabelSizePx } from "../../config/sceneLabelStyle";
import { astronomyPathStrokeWidthPx } from "../../core/astronomyOverlayStrokeAppearance";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../../core/sceneReferenceFrame";
import type { TimeZoneMapLine } from "../../core/timeZoneMap";
import type { CivilDatesPayload } from "../../layers/civilDatesPayload";
import { effectiveOverlayReadabilityLiftVeil01 } from "../../layers/overlayReadabilityHints";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPlan } from "./renderPlanTypes";
import {
  createMapInk,
  mapCreditItem,
  mapLineItems,
  mapTextItem,
  MAP_LABEL_CHARACTER_EM,
} from "./timeZoneMapItems";
import { addMapOutlines, createMapScreen, mapLineDetail, type MapScreen } from "./timeZoneMapPaths";

const TINT_ALPHA = 0.1;
const DATE_LINE_ALPHA = 0.95;
const DATE_LINE_WIDTH = 1.5;
const MIDNIGHT_ALPHA = 0.7;
const NAME_ALPHA = 0.95;
const NAME_SIZE = 1.1;
/** Where the names stand, from the top of the map: over open sea at the date line when it is seen whole. */
const NAMES_AT_HEIGHT = 0.31;

export interface CivilDatesRenderPlanOptions {
  viewportWidthPx: number;
  viewportHeightPx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
  layerOpacity: number;
  payload: CivilDatesPayload;
}

export function buildCivilDatesRenderPlan(options: CivilDatesRenderPlanOptions): RenderPlan {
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
  const items: RenderPlan["items"] = [];

  const tint = createPathBuilder();
  addMapOutlines(tint, payload.tinted, screen, h);
  const tintDescriptor = tint.build();
  if (tintDescriptor.commands.length > 0) {
    items.push(createDescriptorPathItem({ pathDescriptor: tintDescriptor, fill: ink(TINT_ALPHA) }));
  }
  items.push(
    ...mapLineItems(payload.midnight, screen, h, { ink, alpha: MIDNIGHT_ALPHA, widthPx, opacity }),
    ...mapLineItems(payload.dateLine, screen, h, {
      ink,
      alpha: DATE_LINE_ALPHA,
      widthPx: widthPx * DATE_LINE_WIDTH,
      opacity,
    }),
  );

  const labelSizePx = featureLabelSizePx(w);
  const sizePx = labelSizePx * NAME_SIZE;
  const y = h * NAMES_AT_HEIGHT;
  const crossings = crossingsAt([...payload.dateLine, ...payload.midnight], screen, w, y);
  for (const { x, text, align } of placeDateNames(crossings, payload.dateNames, w, sizePx)) {
    items.push(mapTextItem({ x, y }, text, { fill: ink(NAME_ALPHA), sizePx, opacity, align }));
  }
  if (payload.credit !== null) {
    items.push(mapCreditItem(payload.credit, w, { ink, labelSizePx, opacity }));
  }
  return { items };
}

/** Where a line crosses a level of the screen, and the areas on its two sides. */
export type LineCrossing = { readonly x: number; readonly west: number; readonly east: number };

/** All in view, west to east. */
export function crossingsAt(
  lines: readonly TimeZoneMapLine[],
  screen: MapScreen,
  widthPx: number,
  y: number,
): LineCrossing[] {
  const detail = mapLineDetail(screen);
  const crossings: LineCrossing[] = [];
  for (const { left, right, lonLat, bounds } of lines) {
    if (screen.y(bounds.north) > y || screen.y(bounds.south) < y) {
      continue;
    }
    const points = lonLat[detail]!;
    for (let i = 2; i < points.length; i += 2) {
      const y0 = screen.y(points[i - 1]!);
      const y1 = screen.y(points[i + 1]!);
      if (y0 < y === y1 < y) {
        continue;
      }
      const lonDeg = points[i - 2]! + ((points[i]! - points[i - 2]!) * (y - y0)) / (y1 - y0);
      // Going south, east is on the left.
      const [east, west] = y1 > y0 ? [left, right] : [right, left];
      for (const shift of screen.copies(lonDeg, lonDeg)) {
        crossings.push({ x: screen.x(lonDeg) + shift, west, east });
      }
    }
  }
  return crossings.filter(({ x }) => x >= 0 && x <= widthPx).sort((a, b) => a.x - b.x);
}

/** A name on each side of every line, where there is room for it before the next one. */
export function placeDateNames(
  crossings: readonly LineCrossing[],
  dateNames: readonly string[],
  widthPx: number,
  sizePx: number,
): { x: number; text: string; align: "left" | "right" }[] {
  const gapPx = sizePx * 0.7;
  return crossings.flatMap(({ x, west, east }, i) => {
    const names: { x: number; text: string; align: "left" | "right" }[] = [];
    const before = crossings[i - 1]?.x;
    const after = crossings[i + 1]?.x;
    /** Between two lines, room for the names of both, or for that of the first alone. */
    const fits = (text: string, roomPx: number, namesInRoom: number) =>
      text !== "" && namesInRoom * (text.length * MAP_LABEL_CHARACTER_EM * sizePx + gapPx) + gapPx <= roomPx;
    const westName = dateNames[west] ?? "";
    if (fits(westName, x - (before ?? 0), before === undefined ? 1 : 2)) {
      names.push({ x: x - gapPx, text: westName, align: "right" });
    }
    const eastName = dateNames[east] ?? "";
    if (fits(eastName, (after ?? widthPx) - x, 1)) {
      names.push({ x: x + gapPx, text: eastName, align: "left" });
    }
    return names;
  });
}
