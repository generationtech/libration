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

import { canvasFontStringFromRenderTextItem } from "./canvas/canvasTextFontBridge.ts";
import type { RenderTextItem } from "./renderPlan/renderPlanTypes.ts";
import { tryCreateOffscreenCanvas2dContext } from "./topBandHourMarkerTextInkMeasure.ts";

/** Advance width of a text item as drawn, or an estimate where there is no canvas. */
export function measureRenderTextWidthPx(item: RenderTextItem): number {
  const ctx = tryCreateOffscreenCanvas2dContext();
  if (ctx === undefined) {
    return item.text.length * item.font.sizePx * 0.56;
  }
  ctx.font = canvasFontStringFromRenderTextItem(item);
  const textWidth = ctx.measureText(item.text).width;
  const letterSpacingEm = item.letterSpacingEm ?? 0;
  const letterSpacingPx = item.font.sizePx * letterSpacingEm;
  const trackingWidth = item.text.length > 1 ? letterSpacingPx * (item.text.length - 1) : 0;
  return Math.max(0, textWidth + trackingWidth);
}

/** Middle of a line of capitals or digits as drawn, which is not where its baseline setting puts the font's middle. */
export function measureRenderTextInkMiddleYPx(item: RenderTextItem): number {
  const ctx = tryCreateOffscreenCanvas2dContext();
  if (ctx === undefined) {
    return item.y;
  }
  ctx.font = canvasFontStringFromRenderTextItem(item);
  ctx.textBaseline = item.textBaseline;
  const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText("0");
  const middle = item.y + (descent - ascent) / 2;
  return Number.isFinite(middle) ? middle : item.y;
}
