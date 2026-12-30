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

import type { TimeZonesPayload } from "../../layers/timeZonesPayload";
import type { RenderPlan } from "./renderPlanTypes";
import {
  createMapInk,
  mapCreditItem,
  mapLineItems,
  mapTextItem,
  placeAreaLabels,
} from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";

const BORDER_ALPHA = 0.7;
/** Coasts and bands at sea are many and matter less. */
const SEA_EDGE_ALPHA = 0.3;
const SEA_EDGE_WIDTH = 0.7;
const LABEL_ALPHA = 0.9;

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
