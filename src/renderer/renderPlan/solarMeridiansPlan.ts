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

/** Solar noon and midnight in equirectangular scene space: two lines from pole to pole, with names. */

import type { SolarMeridiansPayload } from "../../layers/solarMeridiansPayload";
import { createPathBuilder } from "./pathBuilder";
import type { RenderPlan } from "./renderPlanTypes";
import {
  casedStrokeItems,
  createMapInk,
  mapTextItem,
  MAP_LABEL_CHARACTER_EM,
} from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";

const NOON_ALPHA = 0.75;
const MIDNIGHT_ALPHA = 0.5;
const NAME_ALPHA = 0.9;
/** Where the names stand, from the top of the map: above the names of dates and of most places. */
const NAMES_AT_HEIGHT = 0.07;

export function buildSolarMeridiansRenderPlan(options: MapOverlayOptions<SolarMeridiansPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { w, h, opacity, screen, widthPx, labelSizePx: sizePx } = overlay;
  const { payload } = options;
  const ink = createMapInk(payload.presentation.strokeColor, opacity);
  const gapPx = sizePx * 0.7;
  const top = Math.max(0, screen.y(90));
  const bottom = Math.min(h, screen.y(-90));

  const items: RenderPlan["items"] = [];
  const meridians = [
    { name: "Solar noon", lonDeg: payload.noonLonDeg, alpha: NOON_ALPHA },
    { name: "Solar midnight", lonDeg: payload.midnightLonDeg, alpha: MIDNIGHT_ALPHA },
  ];
  for (const { name, lonDeg, alpha } of meridians) {
    const xs = screen.copies(lonDeg, lonDeg).map((shift) => screen.x(lonDeg) + shift);
    const path = createPathBuilder();
    for (const x of xs) {
      path.moveTo(x, top);
      path.lineTo(x, bottom);
    }
    items.push(...casedStrokeItems(path.build(), { ink, alpha, widthPx, opacity }));
    if (payload.presentation.showNames) {
      const namePx = gapPx + name.length * MAP_LABEL_CHARACTER_EM * sizePx;
      for (const x of xs) {
        const isOnRight = x + namePx <= w;
        const at = { x: isOnRight ? x + gapPx : x - gapPx, y: h * NAMES_AT_HEIGHT };
        items.push(
          mapTextItem(at, name, {
            fill: ink(NAME_ALPHA),
            sizePx,
            opacity,
            align: isOnRight ? "left" : "right",
          }),
        );
      }
    }
  }
  return { items };
}
