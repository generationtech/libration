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

/** Country borders in equirectangular scene space, dashed where they are disputed. */

import type { CountryBordersPayload } from "../../layers/countryBordersPayload";
import { createMapInk, mapLineItems } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import type { RenderPlan } from "./renderPlanTypes";

const BORDER_ALPHA = 0.85;
const WIDTH = 0.85;
const DASH_PX = 5;

export function buildCountryBordersRenderPlan(
  options: MapOverlayOptions<CountryBordersPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, h, opacity } = overlay;
  const { agreed, disputed, presentation } = options.payload;
  const style = {
    ink: createMapInk(presentation.strokeColor, opacity),
    alpha: BORDER_ALPHA,
    widthPx: overlay.widthPx * WIDTH,
    opacity,
  };
  return {
    items: [
      ...mapLineItems(agreed, screen, h, style),
      ...mapLineItems(disputed, screen, h, { ...style, dashPx: DASH_PX }),
    ],
  };
}
