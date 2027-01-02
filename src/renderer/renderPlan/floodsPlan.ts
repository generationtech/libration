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

/** Two small waves where land is flooded, larger the more people are hit, in equirectangular scene space. */

import { floodLabel, FLOOD_ALERTS, type FloodAlert } from "../../core/floods";
import { FLOOD_COLORS } from "../../core/floodColors";
import type { FloodsPayload } from "../../layers/floodsPayload";
import { createMapInk, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

/** From the middle of the mark to its end, by how many people are hit. */
const HALF_WIDTH_EM: Readonly<Record<FloodAlert, number>> = { green: 0.5, orange: 0.68, red: 0.88 };
/** Against half the width. */
const WAVE_HEIGHT = 0.2;
const WAVE_GAP = 0.66;
const LINE_WIDTH = 0.3;
const CASING_WIDTH = 0.68;
const CASING_COLOR = "#04121c";
const NAME_COLOR = "#e4f3ff";
const NAME_ALPHA = 0.95;
const NAME_MARGIN_EM = 0.35;

export function buildFloodsRenderPlan(options: MapOverlayOptions<FloodsPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, opacity, labelSizePx: sizePx } = overlay;
  const { floods, pinNames, presentation } = options.payload;
  const points = floods.flatMap((flood) =>
    copiesNearView(screen, flood.lonDeg, w).map((x) => ({
      x,
      y: screen.y(flood.latDeg),
      text: floodLabel(flood),
      alert: flood.alert,
    })),
  );
  const names = presentation.showLabels
    ? placePointLabels(points, pinNameBoxes(pinNames, screen, w), {
        sizePx,
        pointRadiusPx: sizePx * HALF_WIDTH_EM.red,
        marginPx: sizePx * NAME_MARGIN_EM,
        allPointsDrawn: true,
      })
    : [];
  const casing = createMapInk(CASING_COLOR, opacity);
  const nameInk = createMapInk(NAME_COLOR, opacity);
  return {
    items: [
      // The worst last, so that it lies on top.
      ...FLOOD_ALERTS.flatMap((alert) => {
        const halfPx = sizePx * HALF_WIDTH_EM[alert];
        const marks = points.filter((point) => point.alert === alert);
        if (marks.length === 0) return [];
        const pathDescriptor = waves(marks, halfPx);
        const ink = createMapInk(FLOOD_COLORS[alert], opacity);
        return [
          createDescriptorPathItem({
            pathDescriptor,
            stroke: casing(0.75),
            strokeWidthPx: halfPx * CASING_WIDTH,
          }),
          createDescriptorPathItem({
            pathDescriptor,
            stroke: ink(1),
            strokeWidthPx: Math.max(1.25, halfPx * LINE_WIDTH),
          }),
        ];
      }),
      ...names.map(({ labelX, labelY, text, align }) =>
        mapTextItem(
          { x: labelX, y: labelY },
          text,
          { fill: nameInk(NAME_ALPHA), sizePx, opacity, align },
        ),
      ),
    ],
  };
}

const WAVE_STEPS = 16;

/** Two lines one above the other at each place, each of two waves. */
function waves(
  places: readonly { readonly x: number; readonly y: number }[],
  halfPx: number,
): RenderPathDescriptor {
  const path = createPathBuilder();
  for (const { x, y } of places) {
    for (const row of [-0.5, 0.5]) {
      for (let i = 0; i <= WAVE_STEPS; i++) {
        const along = (2 * i) / WAVE_STEPS - 1;
        const atX = x + along * halfPx;
        const atY = y + halfPx * (row * WAVE_GAP - WAVE_HEIGHT * Math.sin(along * 2 * Math.PI));
        if (i === 0) path.moveTo(atX, atY);
        else path.lineTo(atX, atY);
      }
    }
  }
  return path.build();
}
