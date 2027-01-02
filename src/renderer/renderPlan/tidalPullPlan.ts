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

/** Lines of equal height around the two peaks of the tide, filled stronger toward them. */

import { TIDAL_PULL_STEP_CM } from "../../core/tidalPull";
import type { TidalPullPayload } from "../../layers/tidalPullPayload";
import { createMapInk, MAP_LABEL_CHARACTER_EM, mapLineItems, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { addMapLines, type MapScreen } from "./mapPaths";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { takeRoom } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const TINT_ALPHA = 0.055;
const LINE_ALPHA = 0.72;
/** Where the sea would stand as if there were no Sun and Moon. */
const ZERO_ALPHA = 0.5;
const ZERO_DASH_PX = 7;
const HEIGHT_EM = 1.3;
const PHASE_EM = 0.9;
/** From the height down to what it is called. */
const PHASE_BELOW_EM = 1.25;
/** How far up or down the two lines of text go where a city, the Moon, or the Sun is in the way. */
const MOVES_EM = [0, -1.5, 1.5, 3, -3, 4.5, -4.5];
/** Half the side of the square kept clear around the marks of Moon and Sun. */
const MARK_EM = 1.3;
const CLEAR_EM = 0.3;

export function buildTidalPullRenderPlan(options: MapOverlayOptions<TidalPullPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { contours, moon, sun, peaks, phase, presentation, pinNames } = options.payload;
  const { screen, w, h, opacity, widthPx, labelSizePx } = overlay;
  const ink = createMapInk(presentation.strokeColor, opacity);
  const fromMoon = movedEast(screen, moon.lonDeg);
  const items: RenderPlan["items"] = [];
  if (presentation.showTint) {
    for (const { cm, lines } of contours) {
      if (cm < TIDAL_PULL_STEP_CM) continue;
      const area = createPathBuilder();
      addMapLines(area, lines, fromMoon, h);
      const pathDescriptor = area.build();
      if (pathDescriptor.commands.length > 0) {
        items.push(createDescriptorPathItem({ pathDescriptor, fill: ink(TINT_ALPHA) }));
      }
    }
  }
  for (const { cm, lines } of contours) {
    items.push(
      ...mapLineItems(lines, fromMoon, h, {
        ink,
        alpha: cm === 0 ? ZERO_ALPHA : LINE_ALPHA,
        widthPx: widthPx * 0.8,
        opacity,
        ...(cm === 0 ? { dashPx: ZERO_DASH_PX } : {}),
      }),
    );
  }
  if (presentation.showNames) {
    const taken = pinNameBoxes(pinNames, screen, w);
    const markPx = MARK_EM * labelSizePx;
    for (const { lonDeg, latDeg } of [moon, sun]) {
      const y = screen.y(latDeg);
      for (const x of copiesNearView(screen, lonDeg, w)) {
        taken.push({ left: x - markPx, right: x + markPx, top: y - markPx, bottom: y + markPx });
      }
    }
    const fill = ink(1);
    const halfWidth = (phase.length * MAP_LABEL_CHARACTER_EM * PHASE_EM * labelSizePx) / 2;
    for (const { lonDeg, latDeg, cm } of peaks) {
      for (const x of copiesNearView(screen, lonDeg, w)) {
        if (x < halfWidth || x > w - halfWidth) continue;
        const y = MOVES_EM.map((em) => screen.y(latDeg) + (em - PHASE_BELOW_EM / 2) * labelSizePx).find(
          (y) => {
            const box = {
              left: x - halfWidth,
              right: x + halfWidth,
              top: y - (HEIGHT_EM / 2) * labelSizePx,
              bottom: y + (PHASE_BELOW_EM + PHASE_EM / 2) * labelSizePx,
            };
            return box.top >= 0 && box.bottom <= h && takeRoom(box, taken, labelSizePx * CLEAR_EM);
          },
        );
        if (y === undefined) continue;
        items.push(
          mapTextItem({ x, y }, `+${Math.round(cm)} cm`, {
            fill,
            sizePx: labelSizePx * HEIGHT_EM,
            opacity,
          }),
          mapTextItem({ x, y: y + PHASE_BELOW_EM * labelSizePx }, phase, {
            fill,
            sizePx: labelSizePx * PHASE_EM,
            opacity,
          }),
        );
      }
    }
  }
  return { items };
}

/** For lines with longitudes counted from another meridian. */
function movedEast(screen: MapScreen, lonDeg: number): MapScreen {
  return {
    ...screen,
    x: (lon) => screen.x(lon + lonDeg),
    copies: (west, east) => screen.copies(west + lonDeg, east + lonDeg),
  };
}
