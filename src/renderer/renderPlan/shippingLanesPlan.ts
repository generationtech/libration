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

import type { ShippingLaneLines, ShippingLanesPayload } from "../../layers/shippingLanesPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, mapLineItems, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes, PLACED_OUTSIDE_VIEW_PX } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const STYLE: Readonly<Record<ShippingLaneLines["rank"], { alpha: number; width: number }>> = {
  main: { alpha: 0.95, width: 2 },
  middle: { alpha: 0.8, width: 1.15 },
  small: { alpha: 0.5, width: 0.6 },
};
const NAME_ALPHA = 0.92;
const NAME_MARGIN_EM = 0.6;
const DOT_RADIUS_EM = 0.2;

export function buildShippingLanesRenderPlan(
  options: MapOverlayOptions<ShippingLanesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, widthPx, labelSizePx: sizePx } = overlay;
  const { lanes, places, pinNames, presentation } = options.payload;
  const ink = createMapInk(presentation.strokeColor, opacity);
  const zoom = Math.log2(screen.worldWidthPx / 256);
  const points = places.flatMap(({ lonDeg, latDeg, name, minZoom }) => {
    const y = screen.y(latDeg);
    return minZoom > zoom || y < -PLACED_OUTSIDE_VIEW_PX || y > h + PLACED_OUTSIDE_VIEW_PX
      ? []
      : copiesNearView(screen, lonDeg, w).map((x) => ({ x, y, text: name }));
  });
  const dotPx = sizePx * DOT_RADIUS_EM;
  const placed = placePointLabels(points, pinNameBoxes(pinNames, screen, w), {
    sizePx,
    pointRadiusPx: dotPx,
    marginPx: sizePx * NAME_MARGIN_EM,
  });
  return {
    items: [
      ...lanes.flatMap(({ rank, lines }) =>
        mapLineItems(lines, screen, h, {
          ink,
          alpha: STYLE[rank].alpha,
          widthPx: widthPx * STYLE[rank].width,
          opacity,
        }),
      ),
      ...placed.map(({ x, y }) =>
        createDescriptorPathItem({
          pathDescriptor: circlePathDescriptor(x, y, dotPx),
          fill: ink(NAME_ALPHA),
          stroke: `rgba(8, 12, 20, ${0.7 * opacity})`,
          strokeWidthPx: 1.2,
        }),
      ),
      ...placed.map(({ labelX, labelY, text, align }) =>
        mapTextItem(
          { x: labelX, y: labelY },
          text,
          { fill: ink(NAME_ALPHA), sizePx, opacity, align },
        ),
      ),
    ],
  };
}
