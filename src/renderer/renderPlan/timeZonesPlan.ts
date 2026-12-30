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

import type { MapAreaLabel, TimeZonesPayload } from "../../layers/timeZonesPayload";
import type { RenderPlan } from "./renderPlanTypes";
import {
  createMapInk,
  mapCreditItem,
  mapLineItems,
  mapTextItem,
  MAP_LABEL_CHARACTER_EM,
} from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import type { MapScreen } from "./mapPaths";

const BORDER_ALPHA = 0.7;
/** Coasts and bands at sea are many and matter less. */
const SEA_EDGE_ALPHA = 0.3;
const SEA_EDGE_WIDTH = 0.7;
const LABEL_ALPHA = 0.9;
/** Zones with the same clock lie side by side. One label does for all of them this near, in multiples of its size. */
const SAME_LABEL_GAP_EM = 11;
/** A band at sea is labelled once from top to bottom of the view, so that the labels make a row. */
const SEA_LABEL_GAP_OF_HEIGHT = 0.9;

export function buildTimeZonesRenderPlan(options: MapOverlayOptions<TimeZonesPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { w, h, opacity, screen, widthPx, labelSizePx: sizePx } = overlay;
  const { payload } = options;
  const ink = createMapInk(payload.presentation.strokeColor, opacity);

  const items: RenderPlan["items"] = [
    ...mapLineItems(payload.seaEdges, screen, h, {
      ink,
      alpha: SEA_EDGE_ALPHA,
      widthPx: widthPx * SEA_EDGE_WIDTH,
      opacity,
    }),
    ...mapLineItems(payload.borders, screen, h, { ink, alpha: BORDER_ALPHA, widthPx, opacity }),
  ];
  for (const { x, y, text } of placeAreaLabels(payload.labels, screen, w, h, sizePx)) {
    items.push(mapTextItem({ x, y }, text, { fill: ink(LABEL_ALPHA), sizePx, opacity }));
  }
  items.push(mapCreditItem(payload.credit, w, { ink, labelSizePx: sizePx, opacity }));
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
    const halfWidth = (text.length * MAP_LABEL_CHARACTER_EM * sizePx) / 2;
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
