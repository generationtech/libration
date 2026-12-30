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

/** Tectonic plates in equirectangular scene space: their boundaries by kind, and their names. */

import type { TectonicPlatesPayload } from "../../layers/tectonicPlatesPayload";
import {
  createMapInk,
  mapCreditItem,
  mapLineItems,
  mapTextItem,
  placeAreaLabels,
} from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { addMapLineMarks } from "./mapPaths";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPlan } from "./renderPlanTypes";

const PLAIN_COLOR = "#f5efdf";
const LINE_ALPHA = 0.9;
const TRANSFORM_ALPHA = 0.65;
const SPREADING_WIDTH = 1.5;
const TRANSFORM_WIDTH = 0.8;
const TOOTH_GAP_PX = 18;
const TOOTH_LENGTH_PX = 5;
const NAME_ALPHA = 0.9;

export function buildTectonicPlatesRenderPlan(
  options: MapOverlayOptions<TectonicPlatesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { w, h, opacity, screen, widthPx, labelSizePx: sizePx } = overlay;
  const { payload } = options;
  const parting = createMapInk(payload.presentation.partingColor, opacity);
  const meeting = createMapInk(payload.presentation.meetingColor, opacity);
  const plain = createMapInk(PLAIN_COLOR, opacity);

  const items: RenderPlan["items"] = [
    ...mapLineItems(payload.transform, screen, h, {
      ink: plain,
      alpha: TRANSFORM_ALPHA,
      widthPx: widthPx * TRANSFORM_WIDTH,
      opacity,
    }),
    ...mapLineItems([...payload.subduction, ...payload.collision], screen, h, {
      ink: meeting,
      alpha: LINE_ALPHA,
      widthPx,
      opacity,
    }),
    ...mapLineItems(payload.spreading, screen, h, {
      ink: parting,
      alpha: LINE_ALPHA,
      widthPx: widthPx * SPREADING_WIDTH,
      opacity,
    }),
  ];
  const teeth = createPathBuilder();
  const toothPx = TOOTH_LENGTH_PX + widthPx;
  const spacing = { widthPx: w, heightPx: h, gapPx: TOOTH_GAP_PX };
  addMapLineMarks(payload.subduction, screen, spacing, ({ x, y, dx, dy }) => {
    const half = toothPx * 0.6;
    teeth.moveTo(x - dx * half, y - dy * half);
    teeth.lineTo(x + dx * half, y + dy * half);
    // Left of the way the line goes, on a screen where y points down.
    teeth.lineTo(x + dy * toothPx, y - dx * toothPx);
    teeth.closePath();
  });
  const pathDescriptor = teeth.build();
  if (pathDescriptor.commands.length > 0) {
    items.push(createDescriptorPathItem({ pathDescriptor, fill: meeting(LINE_ALPHA) }));
  }
  for (const { x, y, text } of placeAreaLabels(payload.names, screen, w, h, sizePx)) {
    items.push(mapTextItem({ x, y }, text, { fill: plain(NAME_ALPHA), sizePx, opacity }));
  }
  items.push(
    mapCreditItem(payload.credit, w, {
      ink: plain,
      labelSizePx: sizePx,
      opacity,
      row: payload.creditRow,
    }),
  );
  return { items };
}
