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

/** Sunrise, sunset, and the ends of each twilight, each line fainter than the one before. */

import { sidesOfCircle } from "../../core/viewingArea";
import type { TwilightLinesPayload } from "../../layers/twilightLinesPayload";
import { type NamedLine, placeLineNames } from "./lineNames";
import { casedStrokeItems, createMapInk, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createDescriptorPathItem } from "./pathItemFactories";
import { pinNameBoxes } from "./pinNameBoxes";
import type { RenderPlan } from "./renderPlanTypes";
import { areaBetween, viewingAreaEdge } from "./viewingAreaItems";

/** From sunrise and sunset into the night. */
const LINE_ALPHAS = [0.95, 0.75, 0.6, 0.48];
const LINE_WIDTHS = [1.25, 0.85, 0.75, 0.65];
const NAME_ALPHA = 0.95;
const NAME_EM = 0.88;
const TINT_ALPHA = 0.2;
/** The lines are well apart there in every season, and there are fewer cities than in the north. */
const NAMES_AT_LAT_DEG = -22;

export function buildTwilightLinesRenderPlan(
  options: MapOverlayOptions<TwilightLinesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { lines, presentation, pinNames } = options.payload;
  const { screen, w, opacity, widthPx, labelSizePx } = overlay;
  const ink = createMapInk(presentation.strokeColor, opacity);
  const items: RenderPlan["items"] = [];
  const [sunset, civil] = lines;
  if (presentation.showTint && sunset && civil) {
    items.push(
      createDescriptorPathItem({
        pathDescriptor: areaBetween(sunset.darker, civil.darker, screen),
        fill: ink(TINT_ALPHA),
      }),
    );
  }
  lines.forEach(({ darker }, i) => {
    items.push(
      ...casedStrokeItems(viewingAreaEdge(darker, screen), {
        ink,
        alpha: LINE_ALPHAS[i]!,
        widthPx: widthPx * LINE_WIDTHS[i]!,
        opacity,
      }),
    );
  });
  if (presentation.showNames) {
    const sizePx = labelSizePx * NAME_EM;
    const named = lines.flatMap(({ dawn, dusk, darker }): NamedLine[] => {
      const { east, west } = sidesOfCircle(darker);
      // On the darker side of each line. The edge runs clockwise, but around the South Pole the other way.
      const side = darker.pole === -90 ? "left" : "right";
      return [
        { name: dawn, points: east, side, nearLatDeg: NAMES_AT_LAT_DEG },
        { name: dusk, points: west, side, nearLatDeg: NAMES_AT_LAT_DEG },
      ];
    });
    const taken = pinNameBoxes(pinNames, screen, w);
    for (const { name, x, y, rotationRad } of placeLineNames(named, overlay, sizePx, taken)) {
      items.push(mapTextItem({ x, y }, name, { fill: ink(NAME_ALPHA), sizePx, opacity, rotationRad }));
    }
  }
  return { items };
}
