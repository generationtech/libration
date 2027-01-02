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

/** What the layers of lines and labels on the map have in common: how lines and text look, and the credit. */

import { parseCssColorToRgba8888 } from "../../color/contrastForegroundOnCssBackground";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../../config/productTextFont";
import { sceneLabelEdge } from "../../config/sceneLabelStyle";
import type { MapLabel, MapLine } from "../../core/mapLine";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import type { RenderPath2DItem, RenderTextItem } from "./renderPlanTypes";
import { addMapLines, type MapScreen } from "./mapPaths";

/** A dark edge keeps the lines apart from pale ground. */
const CASING_WIDTH_PX = 1.8;
const CASING_ALPHA = 0.45;
const CREDIT_ALPHA = 0.6;
const CREDIT_MARGIN_PX = 8;
const CREDIT_SIZE = 0.8;
const CREDIT_ROW_EM = 1.5;

/** Width of a character, in multiples of the text size. */
export const MAP_LABEL_CHARACTER_EM = 0.56;

/** A color of a given strength. */
export type MapInk = (alpha: number) => string;

export function createMapInk(css: string, opacity: number): MapInk {
  const { r, g, b } = parseCssColorToRgba8888(css) ?? { r: 245, g: 239, b: 223 };
  return (alpha) => `rgba(${r}, ${g}, ${b}, ${alpha * opacity})`;
}

type StrokeStyle = {
  ink: MapInk;
  alpha: number;
  widthPx: number;
  opacity: number;
  /** Of the dark edge, against the line itself. */
  casingAlpha?: number;
};

export function mapLineItems(
  lines: readonly MapLine[],
  screen: MapScreen,
  heightPx: number,
  /** With `dashPx`, in dashes of that length. */
  style: StrokeStyle & { dashPx?: number },
): RenderPath2DItem[] {
  const path = createPathBuilder();
  addMapLines(path, lines, screen, heightPx, style.dashPx);
  return casedStrokeItems(path.build(), style);
}

/** A stroke over a dark one a little wider. */
export function casedStrokeItems(
  pathDescriptor: RenderPathDescriptor,
  style: StrokeStyle,
): RenderPath2DItem[] {
  if (pathDescriptor.commands.length === 0) {
    return [];
  }
  return [
    createDescriptorPathItem({
      pathDescriptor,
      stroke: `rgba(8, 12, 20, ${style.alpha * (style.casingAlpha ?? CASING_ALPHA) * style.opacity})`,
      strokeWidthPx: style.widthPx + CASING_WIDTH_PX,
    }),
    createDescriptorPathItem({
      pathDescriptor,
      stroke: style.ink(style.alpha),
      strokeWidthPx: style.widthPx,
    }),
  ];
}

export function mapTextItem(
  at: { x: number; y: number },
  text: string,
  style: {
    fill: string;
    sizePx: number;
    opacity: number;
    align?: RenderTextItem["textAlign"];
    baseline?: RenderTextItem["textBaseline"];
    /** Clockwise, around the place given. */
    rotationRad?: number;
  },
): RenderTextItem {
  return {
    kind: "text",
    x: at.x,
    y: at.y,
    text,
    fill: style.fill,
    font: {
      assetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      displayName: "Renderer default",
      sizePx: style.sizePx,
      weight: 500,
      style: "normal",
    },
    textAlign: style.align ?? "center",
    textBaseline: style.baseline ?? "middle",
    stroke: sceneLabelEdge(style.sizePx, 0.62 * style.opacity),
    ...(style.rotationRad ? { rotationRad: style.rotationRad } : {}),
  };
}

/** In the upper right corner of the map; the toolbar covers the lower right one. */
export function mapCreditItem(
  credit: string,
  widthPx: number,
  /** `row` counts the credits above it. */
  style: { ink: MapInk; labelSizePx: number; opacity: number; row?: number },
): RenderTextItem {
  const sizePx = style.labelSizePx * CREDIT_SIZE;
  const y = CREDIT_MARGIN_PX + (style.row ?? 0) * sizePx * CREDIT_ROW_EM;
  return mapTextItem({ x: widthPx - CREDIT_MARGIN_PX, y }, credit, {
    fill: style.ink(CREDIT_ALPHA),
    sizePx,
    opacity: style.opacity,
    align: "right",
    baseline: "top",
  });
}

/** Areas with the same label may lie side by side, as time zones do. One label does for all of them this near, in multiples of its size. */
const SAME_LABEL_GAP_EM = 11;
/** A band at sea is labelled once from top to bottom of the view, so that the labels make a row. */
const SEA_LABEL_GAP_OF_HEIGHT = 0.9;

/** With `atSea`, a band labelled in one row rather than an area of its own. */
type AreaLabel = MapLabel & { readonly atSea?: boolean };

/** The labels that fit in what they are about, wholly in view, each clear of the ones before it. */
export function placeAreaLabels(
  labels: readonly AreaLabel[],
  screen: MapScreen,
  widthPx: number,
  heightPx: number,
  sizePx: number,
): { x: number; y: number; text: string }[] {
  const placed: { x: number; y: number; text: string; atSea: boolean; halfWidth: number }[] =
    [];
  for (const { lonDeg, latDeg, radiusDeg, text, atSea = false } of labels) {
    const halfWidth = (text.length * MAP_LABEL_CHARACTER_EM * sizePx) / 2;
    const y = screen.y(latDeg);
    if (halfWidth > radiusDeg * screen.pxPerDeg || y < sizePx || y > heightPx - sizePx) {
      continue;
    }
    for (const shift of screen.copies(lonDeg, lonDeg)) {
      const x = screen.x(lonDeg) + shift;
      const isInView = x >= halfWidth && x <= widthPx - halfWidth;
      const isClear = placed.every((other) =>
        other.text === text && other.atSea === atSea
          ? Math.hypot(other.x - x, other.y - y) >
            (atSea ? SEA_LABEL_GAP_OF_HEIGHT * heightPx : SAME_LABEL_GAP_EM * sizePx)
          : Math.abs(other.x - x) > other.halfWidth + halfWidth + sizePx / 2 ||
            Math.abs(other.y - y) > sizePx * 1.4,
      );
      if (isInView && isClear) {
        placed.push({ x, y, text, atSea, halfWidth });
      }
    }
  }
  return placed;
}
