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

/** Open rings at the places opposite the pins, in equirectangular scene space. */

import type { OppositesPayload } from "../../layers/oppositesPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const RING_EM = 0.42;
const RING_WIDTH_EM = 0.13;
const RING_ALPHA = 0.95;
const LABEL_ALPHA = 0.92;
const LABEL_MARGIN_EM = 0.5;

export function buildOppositesRenderPlan(
  options: MapOverlayOptions<OppositesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, opacity, labelSizePx: sizePx } = overlay;
  const { places, pinNames, presentation } = options.payload;
  const ringPx = sizePx * RING_EM;
  const points = places.flatMap(({ lonDeg, latDeg, text }) =>
    copiesNearView(screen, lonDeg, w).map((x) => ({ x, y: screen.y(latDeg), text })),
  );
  const labels = presentation.showLabels
    ? placePointLabels(points, pinNameBoxes(pinNames, screen, w), {
        sizePx,
        pointRadiusPx: ringPx,
        marginPx: sizePx * LABEL_MARGIN_EM,
      })
    : [];
  const ink = createMapInk(presentation.color, opacity);
  const ring = (x: number, y: number, stroke: string, strokeWidthPx: number) =>
    createDescriptorPathItem({
      pathDescriptor: circlePathDescriptor(x, y, ringPx),
      stroke,
      strokeWidthPx,
    });
  const widthPx = Math.max(1.2, sizePx * RING_WIDTH_EM);
  return {
    items: [
      ...points.map(({ x, y }) => ring(x, y, `rgba(8, 12, 20, ${0.55 * opacity})`, widthPx + 2)),
      ...points.map(({ x, y }) => ring(x, y, ink(RING_ALPHA), widthPx)),
      ...labels.map(({ labelX, labelY, text, align }) =>
        mapTextItem(
          { x: labelX, y: labelY },
          text,
          { fill: ink(LABEL_ALPHA), sizePx, opacity, align },
        ),
      ),
    ],
  };
}
