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

import type { FlightRoutesPayload } from "../../layers/flightRoutesPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, mapCreditItem, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { addMapLines } from "./mapPaths";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes, PLACED_OUTSIDE_VIEW_PX } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

/** Within one path routes do not add up, so bundles of them grow brighter only as fast as there are paths. */
const PATHS = 6;
const ROUTE_ALPHA = 0.3;
const ROUTE_WIDTH = 0.5;
/** Not that of the routes, which would drown the names where many meet. */
const NAME_COLOR = "#f4fffc";
const NAME_ALPHA = 0.95;
const NAME_MARGIN_EM = 0.6;
const DOT_RADIUS_EM = 0.17;

export function buildFlightRoutesRenderPlan(
  options: MapOverlayOptions<FlightRoutesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, widthPx, labelSizePx: sizePx } = overlay;
  const { routes, cities, pinNames, credit, creditRow, presentation } = options.payload;
  const ink = createMapInk(presentation.strokeColor, opacity);
  const nameInk = createMapInk(NAME_COLOR, opacity);
  const items: RenderPlan["items"] = [];
  for (let i = 0; i < PATHS; i++) {
    const path = createPathBuilder();
    addMapLines(path, routes.filter((_, at) => at % PATHS === i), screen, h);
    const pathDescriptor = path.build();
    if (pathDescriptor.commands.length > 0) {
      items.push(
        createDescriptorPathItem({
          pathDescriptor,
          stroke: ink(ROUTE_ALPHA),
          strokeWidthPx: widthPx * ROUTE_WIDTH,
        }),
      );
    }
  }
  const zoom = Math.log2(screen.worldWidthPx / 256);
  const points = cities.flatMap(({ lonDeg, latDeg, name, minZoom }) => {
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
  for (const { x, y } of placed) {
    items.push(
      createDescriptorPathItem({
        pathDescriptor: circlePathDescriptor(x, y, dotPx),
        fill: nameInk(NAME_ALPHA),
        stroke: `rgba(8, 12, 20, ${0.7 * opacity})`,
        strokeWidthPx: 1.2,
      }),
    );
  }
  for (const { labelX, labelY, text, align } of placed) {
    items.push(
      mapTextItem({ x: labelX, y: labelY }, text, { fill: nameInk(NAME_ALPHA), sizePx, opacity, align }),
    );
  }
  items.push(mapCreditItem(credit, w, { ink: nameInk, labelSizePx: sizePx, opacity, row: creditRow }));
  return { items };
}
