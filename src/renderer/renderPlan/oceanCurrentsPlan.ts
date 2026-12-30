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

/** Ocean currents in equirectangular scene space: lines with arrowheads, and names. */

import type { OceanCurrentsPayload } from "../../layers/oceanCurrentsPayload";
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

const EVEN_COLOR = "#dfe3e6";
const TEXT_COLOR = "#f5efdf";
const STRONG = { alpha: 0.95, width: 1.7, arrowPx: 9 };
const WEAK = { alpha: 0.6, width: 0.8, arrowPx: 6 };
const ARROW_GAP_PX = 60;
const ARROW_HALF_WIDTH = 0.42;
const NAME_ALPHA = 0.95;

export function buildOceanCurrentsRenderPlan(
  options: MapOverlayOptions<OceanCurrentsPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { w, h, opacity, screen, widthPx, labelSizePx: sizePx } = overlay;
  const { payload } = options;
  const inks = {
    warm: createMapInk(payload.presentation.warmColor, opacity),
    cold: createMapInk(payload.presentation.coldColor, opacity),
    even: createMapInk(EVEN_COLOR, opacity),
  };
  const text = createMapInk(TEXT_COLOR, opacity);

  const items: RenderPlan["items"] = [];
  for (const { warmth, isStrong, lines } of payload.currents) {
    const style = isStrong ? STRONG : WEAK;
    const ink = inks[warmth];
    items.push(
      ...mapLineItems(lines, screen, h, {
        ink,
        alpha: style.alpha,
        widthPx: widthPx * style.width,
        opacity,
      }),
    );
    const arrows = createPathBuilder();
    const spacing = { widthPx: w, heightPx: h, gapPx: ARROW_GAP_PX };
    const length = style.arrowPx + widthPx;
    addMapLineMarks(lines, screen, spacing, ({ x, y, dx, dy }) => {
      const half = length * ARROW_HALF_WIDTH;
      const [backX, backY] = [x - (dx * length) / 2, y - (dy * length) / 2];
      arrows.moveTo(x + (dx * length) / 2, y + (dy * length) / 2);
      arrows.lineTo(backX - dy * half, backY + dx * half);
      arrows.lineTo(backX + dy * half, backY - dx * half);
      arrows.closePath();
    });
    const pathDescriptor = arrows.build();
    if (pathDescriptor.commands.length > 0) {
      items.push(createDescriptorPathItem({ pathDescriptor, fill: ink(style.alpha) }));
    }
  }
  for (const { x, y, text: name } of placeAreaLabels(payload.names, screen, w, h, sizePx)) {
    items.push(mapTextItem({ x, y }, name, { fill: text(NAME_ALPHA), sizePx, opacity }));
  }
  items.push(
    mapCreditItem(payload.credit, w, {
      ink: text,
      labelSizePx: sizePx,
      opacity,
      row: payload.creditRow,
    }),
  );
  return { items };
}
