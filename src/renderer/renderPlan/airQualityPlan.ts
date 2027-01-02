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

/**
 * How clean the air is at places: a dot on each, and its index at the left of it in the color of its class.
 * The names of pins and cities stand at the right.
 */

import { featureLabelSizePx } from "../../config/sceneLabelStyle";
import { blackOrWhiteForegroundForBackgroundCss } from "../../color/contrastForegroundOnCssBackground";
import {
  AIR_POLLUTANT_NAMES,
  AIR_QUALITY_CLASSES,
  airQualityClass,
  airQualityIndexText,
  type AirQualityClass,
  type AirQualityScale,
  type AirReading,
} from "../../core/airQuality";
import type { LonLat } from "../../core/greatCircle";
import { wrapSigned180 } from "../../core/planetarySubpoint";
import type { AirQualityPayload } from "../../layers/airQualityPayload";
import { MAP_LABEL_CHARACTER_EM, createMapInk, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { type LabelBox, takeRoom } from "./pointLabels";
import type { RenderPlan, RenderTextItem } from "./renderPlanTypes";

/** In multiples of the text size. */
const HEIGHT_EM = 1.3;
const PADDING_EM = 0.42;
const DOT_RADIUS_EM = 0.24;
const GAP_EM = 0.3;
/** Around each, so that a crowd of them does not hide the land. */
const CLEAR_EM = 0.45;

const EDGE_COLOR = "#0b1016";
const EDGE_ALPHA = 0.6;
const EDGE_PX = 1;
const FILL_ALPHA = 0.94;

type Mark = {
  readonly text: string;
  readonly airClass: AirQualityClass;
  readonly x: number;
  readonly y: number;
  readonly box: LabelBox;
};

export function buildAirQualityRenderPlan(options: MapOverlayOptions<AirQualityPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, opacity, labelSizePx: sizePx } = overlay;
  const { readings, pinNames, presentation } = options.payload;
  const { scale, showCause } = presentation;
  const dotPx = sizePx * DOT_RADIUS_EM;
  // Names keep clear of each other by themselves. A number may not cover that of another place.
  const taken: LabelBox[] = pinNameBoxes(pinNames, screen, w);
  const pinBoxes = taken.length;
  const marks: Mark[] = [];
  for (const reading of readings) {
    const text = markText(reading, scale, showCause);
    const { widthPx, halfPx } = numberSize(text, sizePx);
    const y = screen.y(reading.place.latDeg);
    for (const x of copiesNearView(screen, reading.place.lonDeg, w)) {
      const right = x - dotPx - sizePx * GAP_EM;
      const box = { left: right - widthPx, right, top: y - halfPx, bottom: y + halfPx };
      // A pin has its name next to it, which its own number would be too near to.
      const others = reading.place.isPin ? taken.slice(pinBoxes) : taken;
      if (!takeRoom({ ...box, right: x + dotPx }, others, sizePx * CLEAR_EM)) continue;
      if (others !== taken) taken.push({ ...box, right: x + dotPx });
      marks.push({ text, airClass: airQualityClass(reading.index, scale), x, y, box });
    }
  }
  const edge = createMapInk(EDGE_COLOR, opacity)(EDGE_ALPHA);
  return {
    items: AIR_QUALITY_CLASSES[scale].flatMap((airClass) => {
      const some = marks.filter((mark) => mark.airClass === airClass);
      if (some.length === 0) return [];
      const fill = createMapInk(airClass.color, opacity)(FILL_ALPHA);
      const ink = createMapInk(blackOrWhiteForegroundForBackgroundCss(airClass.color), opacity)(0.92);
      return [
        createDescriptorPathItem({
          pathDescriptor: shapes(some, dotPx),
          fill,
          stroke: edge,
          strokeWidthPx: EDGE_PX,
        }),
        ...some.map(({ text, box, y }): RenderTextItem => {
          const at = { x: (box.left + box.right) / 2, y };
          const { stroke: _edge, ...item } = mapTextItem(at, text, { fill: ink, sizePx, opacity });
          return item;
        }),
      ];
    }),
  };
}

/** The reading whose dot or number is at a place of the map, in the order in which they get room. */
export function airReadingAt(
  { readings, presentation: { scale, showCause } }: AirQualityPayload,
  at: LonLat,
  degreesPerPixel: number,
  sceneWidthPx: number,
): AirReading | null {
  const sizePx = featureLabelSizePx(sceneWidthPx);
  const edgePx = sizePx * (DOT_RADIUS_EM + GAP_EM);
  return (
    readings.find((reading) => {
      const { widthPx, halfPx } = numberSize(markText(reading, scale, showCause), sizePx);
      const upPx = Math.abs(at.latDeg - reading.place.latDeg) / degreesPerPixel;
      const leftPx = wrapSigned180(reading.place.lonDeg - at.lonDeg) / degreesPerPixel;
      return upPx <= halfPx && leftPx <= edgePx + widthPx && leftPx >= -edgePx;
    }) ?? null
  );
}

function numberSize(text: string, sizePx: number): { widthPx: number; halfPx: number } {
  return {
    widthPx: text.length * sizePx * MAP_LABEL_CHARACTER_EM + 2 * sizePx * PADDING_EM,
    halfPx: (sizePx * HEIGHT_EM) / 2,
  };
}

function markText({ index, cause }: AirReading, scale: AirQualityScale, showCause: boolean): string {
  const number = airQualityIndexText(index, scale);
  return showCause ? `${number} ${AIR_POLLUTANT_NAMES[cause].short}` : number;
}

/** The dot and the rounded ground of the number of each mark. */
function shapes(marks: readonly Mark[], dotPx: number): RenderPathDescriptor {
  const path = createPathBuilder();
  for (const { x, y, box } of marks) {
    path.moveTo(x + dotPx, y);
    path.arc(x, y, dotPx, 0, 2 * Math.PI);
    path.closePath();
    const r = (box.bottom - box.top) / 2;
    path.moveTo(box.left + r, box.top);
    path.lineTo(box.right - r, box.top);
    path.arc(box.right - r, y, r, -Math.PI / 2, Math.PI / 2);
    path.lineTo(box.left + r, box.bottom);
    path.arc(box.left + r, y, r, Math.PI / 2, (3 * Math.PI) / 2);
    path.closePath();
  }
  return path.build();
}
