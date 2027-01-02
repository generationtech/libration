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

/** Latitudes of equal daylight: a tint between them, the lines, and the hours on them. */

import type { DayLengthBand } from "../../core/dayLength";
import type { DayLengthPayload } from "../../layers/dayLengthPayload";
import { casedStrokeItems, createMapInk, MAP_LABEL_CHARACTER_EM, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { pinNameBoxes } from "./pinNameBoxes";
import { takeRoom } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const PALE = "#f5efdf";
/** Where the Sun does not set or does not rise; less toward twelve hours. */
const MOST_TINT_ALPHA = 0.17;
const LINE_ALPHA = 0.7;
const ODD_LINE_ALPHA = 0.38;
const TWELVE_WIDTH = 1.5;
const ODD_WIDTH = 0.75;
const HOURS_EM = 0.9;
/** Places for the hours across the map, in order: clear of the names of the climate bands at the left. */
const HOURS_AT_WIDTH = [0.36, 0.42, 0.3];
const CLEAR_EM = 0.3;

const BAND_NAMES: Readonly<Record<DayLengthBand["kind"], string | null>> = {
  allDay: "The Sun does not set",
  allNight: "The Sun does not rise",
  both: null,
};

export function buildDayLengthRenderPlan(options: MapOverlayOptions<DayLengthPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { lines, bands, presentation, pinNames } = options.payload;
  const { screen, w, h, opacity, widthPx, labelSizePx } = overlay;
  const longInk = createMapInk(presentation.longColor, opacity);
  const shortInk = createMapInk(presentation.shortColor, opacity);
  const paleInk = createMapInk(PALE, opacity);
  const inkOf = (hours: number) => (hours > 12 ? longInk : hours < 12 ? shortInk : paleInk);
  const items: RenderPlan["items"] = [];
  const names: RenderPlan["items"] = [];
  const taken = presentation.showNames ? pinNameBoxes(pinNames, screen, w) : [];

  /** Gives the left and right end of the room the name takes, or null where there is none. */
  const addName = (
    text: string,
    y: number,
    sizePx: number,
    fill: string,
  ): readonly [number, number] | null => {
    const halfWidth = (text.length * MAP_LABEL_CHARACTER_EM * sizePx) / 2;
    const top = y - sizePx / 2;
    const bottom = y + sizePx / 2;
    if (!presentation.showNames || top < 0 || bottom > h) return null;
    const x = HOURS_AT_WIDTH.map((part) => part * w).find((x) =>
      takeRoom({ left: x - halfWidth, right: x + halfWidth, top, bottom }, taken, sizePx * CLEAR_EM),
    );
    if (x === undefined) return null;
    names.push(mapTextItem({ x, y }, text, { fill, sizePx, opacity }));
    return [x - halfWidth, x + halfWidth];
  };

  for (const { northDeg, southDeg, kind, hours } of bands) {
    const top = Math.max(0, screen.y(northDeg));
    const bottom = Math.min(h, screen.y(southDeg));
    if (bottom <= top) continue;
    if (presentation.showTint) {
      const area = createPathBuilder();
      area.moveTo(0, top);
      area.lineTo(w, top);
      area.lineTo(w, bottom);
      area.lineTo(0, bottom);
      area.closePath();
      const alpha = (MOST_TINT_ALPHA * Math.abs(hours - 12)) / 12;
      items.push(
        createDescriptorPathItem({ pathDescriptor: area.build(), fill: inkOf(hours)(alpha) }),
      );
    }
    const name = BAND_NAMES[kind];
    if (name !== null && bottom - top > labelSizePx * 1.4) {
      addName(name, (top + bottom) / 2, labelSizePx, inkOf(hours)(0.95));
    }
  }

  // Twelve hours first, then the even ones: where there is no room for all, they say the most.
  const rank = (hours: number): number => (hours === 12 ? 0 : hours % 2 === 0 ? 1 : 2);
  for (const { latDeg, hours } of [...lines].sort((a, b) => rank(a.hours) - rank(b.hours))) {
    const y = screen.y(latDeg);
    if (y < 0 || y > h) continue;
    const gap = addName(`${hours} h`, y, labelSizePx * HOURS_EM, inkOf(hours)(1));
    const path = createPathBuilder();
    path.moveTo(0, y);
    if (gap) {
      path.lineTo(gap[0], y);
      path.moveTo(gap[1], y);
    }
    path.lineTo(w, y);
    const isOdd = hours % 2 === 1;
    items.push(
      ...casedStrokeItems(path.build(), {
        ink: inkOf(hours),
        alpha: isOdd ? ODD_LINE_ALPHA : LINE_ALPHA,
        widthPx: widthPx * (hours === 12 ? TWELVE_WIDTH : isOdd ? ODD_WIDTH : 1),
        opacity,
      }),
    );
  }
  return { items: [...items, ...names] };
}
