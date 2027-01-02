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

/** The day and night lines of the solstices and equinoxes, with today's over them. */

import type { SeasonLineId } from "../../core/seasonLines";
import type { SeasonLinesPayload } from "../../layers/seasonLinesPayload";
import { type NamedLine, placeLineNames } from "./lineNames";
import { casedStrokeItems, createMapInk, type MapInk, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { pinNameBoxes } from "./pinNameBoxes";
import type { RenderPlan } from "./renderPlanTypes";
import { addLine, copiesOf } from "./viewingAreaItems";

const PALE = "#f5efdf";
const SEASON_ALPHA = 0.78;
const SEASON_WIDTH = 0.9;
const TODAY_ALPHA = 1;
const TODAY_WIDTH = 1.7;
/** All lines cross at the equator and are well apart here. */
const NAMES_AT_LAT_DEG = -42;

export function buildSeasonLinesRenderPlan(
  options: MapOverlayOptions<SeasonLinesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { lines, presentation, pinNames } = options.payload;
  const { screen, w, opacity, widthPx, labelSizePx: sizePx } = overlay;
  const inks: Readonly<Record<SeasonLineId, MapInk>> = {
    juneSolstice: createMapInk(presentation.juneColor, opacity),
    decemberSolstice: createMapInk(presentation.decemberColor, opacity),
    equinoxes: createMapInk(PALE, opacity),
    today: createMapInk(PALE, opacity),
  };
  const items: RenderPlan["items"] = [];
  const named: NamedLine[] = [];
  const nameInks: MapInk[] = [];
  for (const { id, name, sunrise, sunset } of lines) {
    const path = createPathBuilder();
    for (const points of [sunrise, sunset]) {
      for (const shift of copiesOf(points, screen)) addLine(path, points, screen, shift, true);
      named.push({ name, points, side: "right", nearLatDeg: NAMES_AT_LAT_DEG });
      nameInks.push(inks[id]);
    }
    items.push(
      ...casedStrokeItems(path.build(), {
        ink: inks[id],
        alpha: id === "today" ? TODAY_ALPHA : SEASON_ALPHA,
        widthPx: widthPx * (id === "today" ? TODAY_WIDTH : SEASON_WIDTH),
        opacity,
      }),
    );
  }
  if (presentation.showNames) {
    const taken = pinNameBoxes(pinNames, screen, w);
    for (const { line, name, x, y, rotationRad } of placeLineNames(named, overlay, sizePx, taken)) {
      items.push(mapTextItem({ x, y }, name, { fill: nameInks[line]!(0.95), sizePx, opacity, rotationRad }));
    }
  }
  return { items };
}
