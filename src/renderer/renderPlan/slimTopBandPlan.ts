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
 * What the slim top band adds to the hour row, which is the full band's own.
 *
 * The ticks stand in the hour row, in the gaps its markers leave. The present-time tick crosses the whole row, in front
 * of the hours. The zone letters reserve no height: they label the columns from inside the map.
 */

import { createTopBandTextGlyph } from "../../glyphs/topBandTextGlyphFromPolicy.ts";
import { emitGlyphToRenderPlan, type GlyphRenderContext } from "../../glyphs/glyphToRenderPlan.ts";
import { resolveTimezoneStripLetterPolicy } from "../../config/topBandVisualPolicy.ts";
import { TOP_CHROME_STYLE } from "../../config/topChromeStyle.ts";
import { paletteRgba } from "../../config/visualPalette.ts";
import type { FontAssetId } from "../../typography/fontAssetTypes.ts";
import { alignCrispLineX } from "../crispLines.ts";
import { measureRenderTextWidthPx } from "../renderTextWidth.ts";
import { topBandWrapOffsetsForCenteredExtent } from "../topBandWrapOffsets.ts";
import type { RenderPlan, RenderPlanItem } from "./renderPlanTypes.ts";

export type SlimTopBandLayout = {
  readonly letterSizePx: number;
  /** How far the zone letters reach into the map, below the band. */
  readonly letterDepthPx: number;
};

export function resolveSlimTopBandLayout(options: {
  viewportHeightPx: number;
  lettersVisible: boolean;
}): SlimTopBandLayout {
  const unit = Math.min(72, Math.max(26, options.viewportHeightPx * 0.03));
  return {
    letterSizePx: Math.max(9.5, unit * 0.33),
    letterDepthPx: options.lettersVisible ? Math.round(unit * 0.8) : 0,
  };
}

/** Tick lengths as fractions of the row height. */
const HOUR_TICK_FRAC = 0.5;
const HALF_HOUR_TICK_FRAC = 0.42;
const QUARTER_TICK_FRAC = 0.3;
const MINOR_TICK_FRAC = 0.16;

/** Below these spacings ticks run together, and are left out. */
const MIN_QUARTER_TICK_SPACING_PX = 5;
const MIN_MINOR_TICK_SPACING_PX = 3.5;

/** Clear space between a marker and the nearest tick, as a fraction of the row height. */
const MARKER_CLEARANCE_FRAC = 0.1;

export type HourMarkerSpan = { readonly minX: number; readonly maxX: number };

/**
 * What the drawn hour markers cover from left to right. Text and boxes are measured. Pictures (clock faces, the noon
 * sun) are not measurable from their paths, so the caller gives their centers and half width.
 */
export function hourMarkerSpans(
  items: readonly RenderPlanItem[],
  widthPx: number,
  pictures: { readonly centerXs: readonly number[]; readonly halfWidthPx: number },
): HourMarkerSpan[] {
  const spans: HourMarkerSpan[] = [];
  for (const item of items) {
    if (item.kind === "text") {
      const half = measureRenderTextWidthPx(item) / 2;
      spans.push({ minX: item.x - half, maxX: item.x + half });
    } else if (item.kind === "rect" && item.width < widthPx) {
      spans.push({ minX: item.x, maxX: item.x + item.width });
    }
  }
  const half = pictures.halfWidthPx;
  for (const x of pictures.centerXs) {
    for (const wrap of topBandWrapOffsetsForCenteredExtent(x, half, widthPx)) {
      spans.push({ minX: x + wrap * widthPx - half, maxX: x + wrap * widthPx + half });
    }
  }
  return spans;
}

/** Large boxed hours are taller than the row. The tick row covers the excess in the full band; here it would lie on the map. */
export function keepBoxesInsideRow(
  items: readonly RenderPlanItem[],
  widthPx: number,
  rowTopPx: number,
  rowHeightPx: number,
): RenderPlanItem[] {
  const top = rowTopPx + 1;
  const bottom = rowTopPx + rowHeightPx - 1;
  return items.map((item) => {
    if (item.kind !== "rect" || item.width >= widthPx) {
      return item;
    }
    const y = Math.max(top, item.y);
    return { ...item, y, height: Math.max(0, Math.min(bottom, item.y + item.height) - y) };
  });
}

/** Ticks standing in the hour row wherever no hour marker is drawn. */
export function buildHourRowTicksRenderPlan(options: {
  widthPx: number;
  rowHeightPx: number;
  /** Middle of the hour markers, on which the ticks are centered. */
  middleYPx: number;
  markerSpans: readonly HourMarkerSpan[];
  hourXs: readonly number[];
  /** Quarter past, half past and quarter to each hour, in that order. */
  quarterXs: readonly number[];
  minorXs: readonly number[];
  hourStroke: string;
  quarterStroke: string;
  minorStroke: string;
  strokeWidthPx: number;
}): RenderPlan {
  const { widthPx: width, rowHeightPx, middleYPx: middle, markerSpans, strokeWidthPx } = options;
  const items: RenderPlanItem[] = [];
  if (!(width > 0) || !(rowHeightPx > 0)) {
    return { items };
  }
  const clearance = rowHeightPx * MARKER_CLEARANCE_FRAC + strokeWidthPx / 2;
  const tick = (tapeX: number, lengthFrac: number, stroke: string): void => {
    const half = (rowHeightPx * lengthFrac) / 2;
    for (const wrap of topBandWrapOffsetsForCenteredExtent(tapeX, 1, width)) {
      const x = tapeX + wrap * width;
      if (markerSpans.some((span) => x > span.minX - clearance && x < span.maxX + clearance)) {
        continue;
      }
      const crispX = alignCrispLineX(x);
      items.push({
        kind: "line",
        x1: crispX,
        y1: Math.round(middle - half),
        x2: crispX,
        y2: Math.round(middle + half),
        stroke,
        strokeWidthPx,
        lineCap: "butt",
      });
    }
  };
  const column = width / 24;
  if (column / 12 >= MIN_MINOR_TICK_SPACING_PX) {
    for (const x of options.minorXs) {
      tick(x, MINOR_TICK_FRAC, options.minorStroke);
    }
  }
  if (column / 4 >= MIN_QUARTER_TICK_SPACING_PX) {
    options.quarterXs.forEach((x, index) => {
      tick(x, index % 3 === 1 ? HALF_HOUR_TICK_FRAC : QUARTER_TICK_FRAC, options.quarterStroke);
    });
  }
  // The list ends with hour 24, which is hour 0 again.
  for (const x of options.hourXs.slice(0, 24)) {
    tick(x, HOUR_TICK_FRAC, options.hourStroke);
  }
  return { items };
}

export function buildSlimTopBandLettersRenderPlan(options: {
  layout: SlimTopBandLayout;
  widthPx: number;
  /** Bottom edge of the band, where the map starts. */
  topPx: number;
  letters: readonly { readonly letter: string; readonly centerX: number; readonly active: boolean }[];
  fontAssetId: FontAssetId;
  glyphRenderContext: GlyphRenderContext;
}): RenderPlan {
  const items: RenderPlanItem[] = [];
  const { layout, widthPx: width, topPx: top } = options;
  const depth = layout.letterDepthPx;
  if (!(width > 0) || !(depth > 0)) {
    return { items };
  }
  items.push({
    kind: "linearGradientRect",
    x: 0,
    y: top,
    width,
    height: depth,
    x1: 0,
    y1: top,
    x2: 0,
    y2: top + depth,
    stops: [
      { offset: 0, color: paletteRgba("inkDeep", 0.72) },
      { offset: 1, color: paletteRgba("inkDeep", 0) },
    ],
  });
  const policy = resolveTimezoneStripLetterPolicy(TOP_CHROME_STYLE, options.fontAssetId);
  for (const { letter, centerX, active } of options.letters) {
    const letterItems: RenderPlanItem[] = [];
    emitGlyphToRenderPlan(
      createTopBandTextGlyph(letter, {
        ...policy,
        fill: active ? paletteRgba("brass", 1) : paletteRgba("ivory", 0.72),
      }),
      { cx: centerX, cy: top + depth * 0.52, size: layout.letterSizePx },
      options.glyphRenderContext,
      letterItems,
    );
    for (const item of letterItems) {
      // Ice can lie under them.
      items.push(
        item.kind === "text"
          ? { ...item, stroke: { color: paletteRgba("inkDeep", 0.8), widthPx: 2.5, lineJoin: "round" } }
          : item,
      );
    }
  }
  return { items };
}
