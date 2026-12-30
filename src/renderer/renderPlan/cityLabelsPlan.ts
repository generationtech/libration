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

/** City names in equirectangular scene space, the most important first, as many as have room. */

import type { CityLabelsPresentation } from "../../core/cityLabelsPresentation";
import {
  type CityLabelsPayload,
  type DrawnPinNames,
} from "../../layers/cityLabelsPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes, PLACED_OUTSIDE_VIEW_PX } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const NAME_ALPHA = 0.88;
const DOT_ALPHA = 0.9;
const DOT_RADIUS_EM = 0.15;
const CAPITAL_RING_EM = 0.3;
const SIZE: Readonly<Record<CityLabelsPresentation["size"], number>> = {
  small: 0.86,
  medium: 1,
  large: 1.22,
};
/** Added to how far in the view is, so that places come in earlier or later. */
const ZOOM_SHIFT: Readonly<Record<CityLabelsPresentation["density"], number>> = {
  few: -0.9,
  normal: 0.4,
  many: 1.8,
};
/** Space between one name and the next, in multiples of their size. */
const MARGIN_EM: Readonly<Record<CityLabelsPresentation["density"], number>> = {
  few: 2,
  normal: 0.8,
  many: 0.4,
};
/** A city this near a pin is the one the pin names. */
const SAME_CITY_DEG = 0.25;

export function buildCityLabelsRenderPlan(
  options: MapOverlayOptions<CityLabelsPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity } = overlay;
  const { places, pinNames, presentation } = options.payload;
  const sizePx = overlay.labelSizePx * SIZE[presentation.size];
  const ringPx = sizePx * CAPITAL_RING_EM;
  const maxZoom = Math.log2(screen.worldWidthPx / 256) + ZOOM_SHIFT[presentation.density];
  const points: { x: number; y: number; text: string; isCapital: boolean }[] = [];
  for (const { lonDeg, latDeg, name, isCapital, minZoom } of places) {
    if (minZoom > maxZoom) {
      break;
    }
    const y = screen.y(latDeg);
    if (
      (presentation.capitalsOnly && !isCapital) ||
      y < -PLACED_OUTSIDE_VIEW_PX ||
      y > h + PLACED_OUTSIDE_VIEW_PX ||
      isPinned(pinNames, lonDeg, latDeg)
    ) {
      continue;
    }
    for (const x of copiesNearView(screen, lonDeg, w)) {
      points.push({ x, y, text: name, isCapital });
    }
  }
  const placed = placePointLabels(points, pinNameBoxes(pinNames, screen, w), {
    sizePx,
    pointRadiusPx: ringPx,
    marginPx: sizePx * MARGIN_EM[presentation.density],
  }).filter(
    ({ x, y, text }) =>
      Math.abs(x - w / 2) < w / 2 + text.length * sizePx && y > -sizePx && y < h + sizePx,
  );
  const ink = createMapInk(presentation.color, opacity);
  return {
    items: [
      ...placed.map(({ x, y }) =>
        createDescriptorPathItem({
          pathDescriptor: circlePathDescriptor(x, y, sizePx * DOT_RADIUS_EM),
          fill: ink(DOT_ALPHA),
          stroke: `rgba(8, 12, 20, ${0.6 * opacity})`,
          strokeWidthPx: 1,
        }),
      ),
      ...placed
        .filter(({ isCapital }) => isCapital)
        .map(({ x, y }) =>
          createDescriptorPathItem({
            pathDescriptor: circlePathDescriptor(x, y, ringPx),
            stroke: ink(DOT_ALPHA),
            strokeWidthPx: Math.max(0.9, sizePx * 0.08),
          }),
        ),
      ...placed.map(({ labelX, labelY, text, align }) =>
        mapTextItem({ x: labelX, y: labelY }, text, { fill: ink(NAME_ALPHA), sizePx, opacity, align }),
      ),
    ],
  };
}

function isPinned({ pins }: DrawnPinNames, lonDeg: number, latDeg: number): boolean {
  return pins.some(
    (pin) =>
      Math.abs(pin.latDeg - latDeg) < SAME_CITY_DEG &&
      Math.abs(pin.lonDeg - lonDeg) < SAME_CITY_DEG,
  );
}
