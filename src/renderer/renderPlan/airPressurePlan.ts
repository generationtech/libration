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

import { type PressureCenter, STRONG_ISOBAR_STEP_HPA } from "../../core/airPressure";
import type { AirPressurePayload } from "../../layers/airPressurePayload";
import { createMapInk, MAP_LABEL_CHARACTER_EM, mapLineItems, mapTextItem } from "./mapItems";
import { type MapOverlay, type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { addMapLineMarks } from "./mapPaths";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import type { LabelBox } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

type Items = RenderPlan["items"][number][];

const LINE_WIDTH = 0.75;
const STRONG_LINE_WIDTH = 1.5;
const LINE_ALPHA = 0.62;
const STRONG_LINE_ALPHA = 0.9;

const CENTER_COLORS: Readonly<Record<PressureCenter["kind"], string>> = {
  high: "#8fc7ff",
  low: "#ff9a8a",
};
const CENTER_LETTERS: Readonly<Record<PressureCenter["kind"], string>> = { high: "H", low: "L" };

/** Sizes in multiples of the text size of the map. */
const LETTER_EM = 1.75;
const CENTER_VALUE_EM = 0.85;
/** From the middle of a letter to that of the number beneath it. */
const CENTER_VALUE_BELOW_EM = 1.25;
/** How far up or down a letter moves where its place is taken, as by the name of a city. */
const CENTER_MOVES_EM = [0, -1, 1, -2, 2];
const LINE_VALUE_EM = 0.78;
/** Along a line, from one number to the next. */
const LINE_VALUE_GAP_EM = 34;
const CLEAR_EM = 0.3;

export function buildAirPressureRenderPlan(
  options: MapOverlayOptions<AirPressurePayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { payload } = options;
  const { screen, w } = overlay;
  const taken = pinNameBoxes(payload.pinNames, screen, w);
  // Centers find room before numbers do, and are drawn over the lines.
  const centers = payload.presentation.showCenters ? centerItems(payload, overlay, taken) : [];
  const values = payload.presentation.showValues ? valueItems(payload, overlay, taken) : [];
  return { items: [...lineItems(payload, overlay), ...values, ...centers] };
}

const isStrong = (hPa: number): boolean => hPa % STRONG_ISOBAR_STEP_HPA === 0;

function lineItems(
  { isobars, presentation }: AirPressurePayload,
  { screen, h, widthPx, opacity }: MapOverlay,
): Items {
  const ink = createMapInk(presentation.color, opacity);
  const linesOf = (strong: boolean) =>
    isobars.filter(({ hPa }) => isStrong(hPa) === strong).flatMap(({ lines }) => lines);
  return [
    ...mapLineItems(linesOf(false), screen, h, {
      ink,
      alpha: LINE_ALPHA,
      widthPx: widthPx * LINE_WIDTH,
      opacity,
    }),
    ...mapLineItems(linesOf(true), screen, h, {
      ink,
      alpha: STRONG_LINE_ALPHA,
      widthPx: widthPx * STRONG_LINE_WIDTH,
      opacity,
    }),
  ];
}

function centerItems(
  { centers }: AirPressurePayload,
  { screen, w, h, opacity, labelSizePx }: MapOverlay,
  taken: LabelBox[],
): Items {
  const letterPx = labelSizePx * LETTER_EM;
  const valuePx = labelSizePx * CENTER_VALUE_EM;
  const items: Items = [];
  for (const { kind, lonDeg, latDeg, hPa } of centers) {
    const value = hPa.toFixed(0);
    const valueBelowPx = labelSizePx * CENTER_VALUE_BELOW_EM;
    const halfWidth = (value.length * MAP_LABEL_CHARACTER_EM * valuePx) / 2;
    const fill = createMapInk(CENTER_COLORS[kind], opacity)(1);
    for (const x of copiesNearView(screen, lonDeg, w)) {
      const places = CENTER_MOVES_EM.map((em) => screen.y(latDeg) + em * labelSizePx);
      const y = places.find((place) => {
        const top = place - letterPx / 2;
        const bottom = place + valueBelowPx + valuePx / 2;
        const box = { left: x - halfWidth, right: x + halfWidth, top, bottom };
        return top >= 0 && bottom <= h && takeRoom(box, taken, labelSizePx * CLEAR_EM);
      });
      if (y === undefined) {
        continue;
      }
      items.push(
        mapTextItem({ x, y }, CENTER_LETTERS[kind], { fill, sizePx: letterPx, opacity }),
        mapTextItem({ x, y: y + valueBelowPx }, value, {
          fill: createMapInk("#ffffff", opacity)(0.92),
          sizePx: valuePx,
          opacity,
        }),
      );
    }
  }
  return items;
}

function valueItems(
  { isobars, presentation }: AirPressurePayload,
  { screen, w, h, opacity, labelSizePx }: MapOverlay,
  taken: LabelBox[],
): Items {
  const sizePx = labelSizePx * LINE_VALUE_EM;
  const gapPx = labelSizePx * LINE_VALUE_GAP_EM;
  const fill = createMapInk(presentation.color, opacity)(1);
  const items: Items = [];
  // The strong lines first, for they say the most.
  const ordered = [...isobars].sort((a, b) => Number(isStrong(b.hPa)) - Number(isStrong(a.hPa)));
  for (const { hPa, lines } of ordered) {
    const text = String(hPa);
    const halfWidth = (text.length * MAP_LABEL_CHARACTER_EM * sizePx) / 2;
    addMapLineMarks(lines, screen, { widthPx: w, heightPx: h, gapPx }, ({ x, y }) => {
      const box = {
        left: x - halfWidth,
        right: x + halfWidth,
        top: y - sizePx / 2,
        bottom: y + sizePx / 2,
      };
      if (box.top >= 0 && box.bottom <= h && takeRoom(box, taken, labelSizePx * CLEAR_EM)) {
        items.push(mapTextItem({ x, y }, text, { fill, sizePx, opacity }));
      }
    });
  }
  return items;
}

/** False when something is already there. */
function takeRoom(box: LabelBox, taken: LabelBox[], clearPx: number): boolean {
  const isFree = taken.every(
    (other) =>
      other.left > box.right + clearPx ||
      other.right < box.left - clearPx ||
      other.top > box.bottom + clearPx ||
      other.bottom < box.top - clearPx,
  );
  if (isFree) {
    taken.push(box);
  }
  return isFree;
}
