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

/** Climate bands in equirectangular scene space: a tint, the parallels between them, and names. */

import type { ClimateBandsPayload } from "../../layers/climateBandsPayload";
import { casedStrokeItems, createMapInk, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPlan } from "./renderPlanTypes";

const TINT_ALPHA = 0.1;
const LINE_ALPHA = 0.8;
const NAME_ALPHA = 0.95;
const BAND_NAME_ALPHA = 0.8;
const BAND_NAME_SIZE = 1.35;
/** Where names start, across the map: clear of the clock on the left and the settings on the right. */
const NAMES_AT_WIDTH = 0.2;

export function buildClimateBandsRenderPlan(
  options: MapOverlayOptions<ClimateBandsPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { w, h, opacity, screen, widthPx, labelSizePx } = overlay;
  const { bands, parallels, presentation } = options.payload;
  const tropicalInk = createMapInk(presentation.tropicalColor, opacity);
  const polarInk = createMapInk(presentation.polarColor, opacity);
  const inks = {
    tropical: tropicalInk,
    polar: polarInk,
    temperate: createMapInk("#f5efdf", opacity),
  };
  const items: RenderPlan["items"] = [];
  const names: RenderPlan["items"] = [];
  const nameAt = { x: w * NAMES_AT_WIDTH };

  for (const { name, zone, northDeg, southDeg } of bands) {
    const top = Math.max(0, screen.y(northDeg));
    const bottom = Math.min(h, screen.y(southDeg));
    if (bottom <= top) {
      continue;
    }
    if (presentation.showTint && zone !== "temperate") {
      const area = createPathBuilder();
      area.moveTo(0, top);
      area.lineTo(w, top);
      area.lineTo(w, bottom);
      area.lineTo(0, bottom);
      area.closePath();
      items.push(createDescriptorPathItem({ pathDescriptor: area.build(), fill: inks[zone](TINT_ALPHA) }));
    }
    const sizePx = labelSizePx * BAND_NAME_SIZE;
    // Between the lines above and below, clear of the names that stand on them.
    const isEquatorIn = northDeg > 0 && southDeg < 0;
    const y = isEquatorIn ? (Math.max(top, screen.y(0)) + bottom) / 2 : (top + bottom) / 2;
    if (bottom - top > 5 * sizePx && bottom - y > 2 * sizePx) {
      names.push(
        mapTextItem({ ...nameAt, y }, name, {
          fill: inks[zone](BAND_NAME_ALPHA),
          sizePx,
          opacity,
          align: "left",
        }),
      );
    }
  }

  for (const { name, zone, latDeg } of parallels) {
    const y = screen.y(latDeg);
    if (y < 0 || y > h) {
      continue;
    }
    const path = createPathBuilder();
    path.moveTo(0, y);
    path.lineTo(w, y);
    items.push(...casedStrokeItems(path.build(), { ink: inks[zone], alpha: LINE_ALPHA, widthPx, opacity }));
    const sizePx = labelSizePx;
    if (y > 2 * sizePx) {
      names.push(
        mapTextItem({ ...nameAt, y: y - sizePx * 0.4 }, name, {
          fill: inks[zone](NAME_ALPHA),
          sizePx,
          opacity,
          align: "left",
          baseline: "bottom",
        }),
      );
    }
  }
  return { items: presentation.showNames ? [...items, ...names] : items };
}
