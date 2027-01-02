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

/** The locator grid: fields with their letters, and, zoomed in, squares with their own. */

import { LOCATOR_FIELD, LOCATOR_SQUARE, locatorField, locatorSquare } from "../../core/locatorGrid";
import type { LocatorGridPayload } from "../../layers/locatorGridPayload";
import { casedStrokeItems, createMapInk, mapTextItem } from "./mapItems";
import { type MapOverlay, type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import type { RenderPathDescriptor } from "./pathTypes";
import type { RenderPlan } from "./renderPlanTypes";

const FIELD_LINE_ALPHA = 0.62;
const FIELD_NAME_ALPHA = 0.62;
const FIELD_NAME_EM = 1.5;
const SQUARE_LINE_ALPHA = 0.3;
const SQUARE_LINE_WIDTH = 0.6;
const SQUARE_NAME_ALPHA = 0.85;
const SQUARE_NAME_EM = 0.85;
/** Squares are drawn from this width up, and named once they are wide enough for it. */
const SQUARES_FROM_PX = 20;
const SQUARE_NAMES_FROM_EM = 4.4;

/** The last plan for each look of the layer: only the view changes the grid. */
const lastPlans = new WeakMap<
  LocatorGridPayload["presentation"],
  { view: string; plan: RenderPlan }
>();

export function buildLocatorGridRenderPlan(
  options: MapOverlayOptions<LocatorGridPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { presentation } = options.payload;
  const { w, h, opacity, screen, widthPx } = overlay;
  const view = [w, h, opacity, screen.x(0), screen.y(0), screen.pxPerDeg, widthPx.toFixed(2)].join();
  const last = lastPlans.get(presentation);
  if (last?.view === view) {
    return last.plan;
  }
  const plan = drawGrid(presentation, overlay);
  lastPlans.set(presentation, { view, plan });
  return plan;
}

type Cells = { readonly lonDeg: number; readonly latDeg: number };

function drawGrid(
  { strokeColor, showNames }: LocatorGridPayload["presentation"],
  overlay: MapOverlay,
): RenderPlan {
  const { screen, opacity, widthPx, labelSizePx } = overlay;
  const ink = createMapInk(strokeColor, opacity);
  const squarePx = LOCATOR_SQUARE.lonDeg * screen.pxPerDeg;
  const hasSquares = squarePx >= SQUARES_FROM_PX;
  const namesSquares = showNames && squarePx >= SQUARE_NAMES_FROM_EM * labelSizePx;
  const items: RenderPlan["items"] = [];
  if (hasSquares) {
    items.push(
      ...casedStrokeItems(linesOf(LOCATOR_SQUARE, overlay), {
        ink,
        alpha: SQUARE_LINE_ALPHA,
        widthPx: widthPx * SQUARE_LINE_WIDTH,
        opacity,
      }),
    );
  }
  items.push(
    ...casedStrokeItems(linesOf(LOCATOR_FIELD, overlay), {
      ink,
      alpha: FIELD_LINE_ALPHA,
      widthPx,
      opacity,
    }),
  );
  const names = !showNames
    ? []
    : namesSquares
      ? namesOf(LOCATOR_SQUARE, locatorSquare, overlay, {
          fill: ink(SQUARE_NAME_ALPHA),
          sizePx: labelSizePx * SQUARE_NAME_EM,
        })
      : namesOf(LOCATOR_FIELD, locatorField, overlay, {
          fill: ink(FIELD_NAME_ALPHA),
          sizePx: labelSizePx * FIELD_NAME_EM,
        });
  // Not `isKept`: a picture of five hundred names made each frame wait four times longer than drawing them.
  return { items: [...items, ...names] };
}

/** The steps of a grid that are in view, unwrapped. */
function stepsInView(size: Cells, { screen, w, h }: MapOverlay) {
  const lonAtLeft = -screen.x(0) / screen.pxPerDeg;
  // The map may be taller or flatter than the world is.
  const pxPerLatDeg = (screen.y(-90) - screen.y(0)) / 90;
  const latAtTop = screen.y(0) / pxPerLatDeg;
  const first = (deg: number, step: number, origin: number) =>
    Math.floor((deg - origin) / step) * step + origin;
  const lons: number[] = [];
  const lats: number[] = [];
  const lonAtRight = lonAtLeft + w / screen.pxPerDeg;
  for (let lon = first(lonAtLeft, size.lonDeg, -180); lon <= lonAtRight; lon += size.lonDeg) {
    lons.push(lon);
  }
  const south = Math.max(-90, latAtTop - h / pxPerLatDeg);
  for (let lat = first(south, size.latDeg, -90); lat <= Math.min(90, latAtTop); lat += size.latDeg) {
    lats.push(lat);
  }
  return { lons, lats };
}

function linesOf(size: Cells, overlay: MapOverlay): RenderPathDescriptor {
  const { screen, w, h } = overlay;
  const { lons, lats } = stepsInView(size, overlay);
  const path = createPathBuilder();
  const top = Math.max(0, screen.y(90));
  const bottom = Math.min(h, screen.y(-90));
  for (const lon of lons) {
    path.moveTo(screen.x(lon), top);
    path.lineTo(screen.x(lon), bottom);
  }
  for (const lat of lats) {
    path.moveTo(0, screen.y(lat));
    path.lineTo(w, screen.y(lat));
  }
  return path.build();
}

function namesOf(
  size: Cells,
  nameOf: (at: Cells) => string,
  overlay: MapOverlay,
  { fill, sizePx }: { fill: string; sizePx: number },
): RenderPlan["items"][number][] {
  const { screen, w, h, opacity } = overlay;
  const { lons, lats } = stepsInView(size, overlay);
  const names: RenderPlan["items"][number][] = [];
  for (const west of lons) {
    for (const south of lats) {
      const middle = { lonDeg: west + size.lonDeg / 2, latDeg: south + size.latDeg / 2 };
      const at = { x: screen.x(middle.lonDeg), y: screen.y(middle.latDeg) };
      const isInView = at.x > sizePx * 1.5 && at.x < w - sizePx * 1.5 && at.y > sizePx && at.y < h - sizePx;
      if (isInView && middle.latDeg < 90) {
        names.push(mapTextItem(at, nameOf(middle), { fill, sizePx, opacity }));
      }
    }
  }
  return names;
}
