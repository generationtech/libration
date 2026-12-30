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
 * The slim top band: one ruler whose lower edge is the top edge of the map.
 *
 * It says what the full band says in about a third of the height. Hour numbers slide over the ruler as they do there,
 * brighter by day than by night. Midnight carries the date that starts there. The finest ticks are drawn only around
 * the needle, where the ruler is read. The zone letters reserve no height: they label the columns from inside the map.
 */

import { createTopBandTextGlyph } from "../../glyphs/topBandTextGlyphFromPolicy.ts";
import { emitGlyphToRenderPlan, type GlyphRenderContext } from "../../glyphs/glyphToRenderPlan.ts";
import { resolveTimezoneStripLetterPolicy } from "../../config/topBandVisualPolicy.ts";
import { TOP_CHROME_STYLE } from "../../config/topChromeStyle.ts";
import { paletteRgba } from "../../config/visualPalette.ts";
import { tapeHourToX } from "../../core/tapeRegistration.ts";
import { readWallClockPartsInZone } from "../../core/wallTimeInZone.ts";
import type { FontAssetId } from "../../typography/fontAssetTypes.ts";
import { alignCrispLineX, alignCrispLineY } from "../crispLines.ts";
import { adjacentHourLabelsClear, hourLabelStep, type HourLabelItems } from "../topBandHourLabelThinning.ts";
import { topBandWrapOffsetsForCenteredExtent } from "../topBandWrapOffsets.ts";
import type { RenderPlan, RenderPlanItem } from "./renderPlanTypes.ts";

const HOURS = 24;
const MS_PER_DAY = 86_400_000;

/** Height of the whole band at size 1, as a fraction of the viewport height, within readable and tasteful limits. */
const HEIGHT_FRAC = 0.03;
const HEIGHT_MIN_PX = 26;
const HEIGHT_MAX_PX = 72;

/** Below these spacings ticks run together, and are left out. */
const MIN_QUARTER_TICK_SPACING_PX = 5;
const MIN_FINE_TICK_SPACING_PX = 3.5;

/** Hours either side of the needle over which the finest ticks fade out. */
const FINE_TICK_REACH_HOURS = 1.5;

const NIGHT_NUMBER_ALPHA = 0.44;
const DAY_NUMBER_ALPHA = 0.98;

export type SlimTopBandLayout = {
  readonly heightPx: number;
  readonly numbersVisible: boolean;
  readonly ticksVisible: boolean;
  readonly lettersVisible: boolean;
  readonly numberCenterYPx: number;
  readonly numberSizePx: number;
  readonly hourTickPx: number;
  readonly letterSizePx: number;
  /** How far the zone letters reach into the map, below the band. */
  readonly letterDepthPx: number;
};

export function resolveSlimTopBandLayout(options: {
  viewportHeightPx: number;
  sizeMultiplier: number;
  numbersVisible: boolean;
  ticksVisible: boolean;
  lettersVisible: boolean;
}): SlimTopBandLayout {
  const { numbersVisible, ticksVisible, lettersVisible } = options;
  const unit =
    Math.min(HEIGHT_MAX_PX, Math.max(HEIGHT_MIN_PX, options.viewportHeightPx * HEIGHT_FRAC)) *
    options.sizeMultiplier;
  const numbersH = numbersVisible ? unit * 0.74 : 0;
  const ticksH = ticksVisible ? unit * 0.26 : 0;
  return {
    heightPx: Math.round(numbersH + ticksH),
    numbersVisible,
    ticksVisible,
    lettersVisible,
    numberCenterYPx: numbersH * 0.52,
    numberSizePx: unit * 0.5,
    hourTickPx: unit * 0.2,
    letterSizePx: Math.max(9.5, unit * 0.33),
    letterDepthPx: lettersVisible ? Math.round(unit * 0.8) : 0,
  };
}

/** 0 at midnight, 1 at noon. */
function dayness(hour: number): number {
  return 0.5 - 0.5 * Math.cos((hour / HOURS) * 2 * Math.PI);
}

const midnightDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** The date that starts at the midnight on the ruler, such as "Jun 16". A weekday would read as the Sun once a week. */
export function slimTopBandMidnightLabel(nowMs: number, timeZone: string, midnightIsAhead: boolean): string {
  const { y, mo, d } = readWallClockPartsInZone(nowMs, timeZone);
  return midnightDateFormat.format(Date.UTC(y, mo - 1, d) + (midnightIsAhead ? MS_PER_DAY : 0));
}

export type SlimTopBandPlanOptions = {
  layout: SlimTopBandLayout;
  widthPx: number;
  nowMs: number;
  /** Zone whose hours the ruler counts: the reference zone, or UTC. */
  timeZone: string;
  /** Hour of day in {@link timeZone}, which the needle reads. */
  fractionalHour: number;
  /** Where the needle stands: x of the reference meridian. */
  readPointXPx: number;
  hourLabel: (hour0To23: number) => string;
  letters: readonly { readonly letter: string; readonly centerX: number; readonly active: boolean }[];
  fontAssetId: FontAssetId;
  glyphRenderContext: GlyphRenderContext;
};

export function buildSlimTopBandRenderPlan(options: SlimTopBandPlanOptions): RenderPlan {
  const { layout, widthPx: width } = options;
  const items: RenderPlanItem[] = [];
  if (!(width > 0)) {
    return { items };
  }
  const bottom = layout.heightPx;
  if (bottom > 0) {
    items.push({
      kind: "rect",
      x: 0,
      y: 0,
      width,
      height: bottom,
      fill: TOP_CHROME_STYLE.instrument.stripBackground,
    });
  }
  if (layout.lettersVisible) {
    pushLetters(items, options);
  }
  if (layout.ticksVisible) {
    pushTicks(items, options);
  }
  if (layout.numbersVisible) {
    pushNumbers(items, options);
  }
  if (bottom > 0) {
    pushNeedle(items, options);
  }
  return { items };
}

function pushVertical(
  items: RenderPlanItem[],
  x: number,
  y1: number,
  y2: number,
  stroke: string,
  strokeWidthPx: number,
): void {
  items.push({ kind: "line", x1: x, y1, x2: x, y2, stroke, strokeWidthPx, lineCap: "butt" });
}

function pushTicks(items: RenderPlanItem[], options: SlimTopBandPlanOptions): void {
  const { layout, widthPx: width, fractionalHour, readPointXPx } = options;
  const bottom = layout.heightPx;
  const column = width / HOURS;
  const y = alignCrispLineY(bottom - 1);
  items.push({
    kind: "line",
    x1: 0,
    y1: y,
    x2: width,
    y2: y,
    stroke: paletteRgba("ivory", 0.2),
    strokeWidthPx: 1,
    lineCap: "butt",
  });
  const tick = (hour: number, lengthPx: number, alpha: number): void => {
    const x = tapeHourToX(hour, fractionalHour, width, readPointXPx / width);
    for (const wrap of topBandWrapOffsetsForCenteredExtent(x, 1, width)) {
      pushVertical(
        items,
        alignCrispLineX(x + wrap * width),
        bottom - lengthPx,
        bottom,
        paletteRgba("ivory", Number(alpha.toFixed(3))),
        1,
      );
    }
  };
  const quarters = column / 4 >= MIN_QUARTER_TICK_SPACING_PX;
  for (let hour = 0; hour < HOURS; hour += 1) {
    tick(hour, layout.hourTickPx, 0.35 + 0.4 * dayness(hour));
    if (quarters) {
      for (const quarter of [0.25, 0.5, 0.75]) {
        tick(hour + quarter, layout.hourTickPx * 0.55, 0.28);
      }
    }
  }
  if (column / 12 < MIN_FINE_TICK_SPACING_PX) {
    return;
  }
  const first = Math.ceil((fractionalHour - FINE_TICK_REACH_HOURS) * 12);
  const last = Math.floor((fractionalHour + FINE_TICK_REACH_HOURS) * 12);
  for (let i = first; i <= last; i += 1) {
    if (i % 3 !== 0) {
      const nearness = 1 - Math.abs(i / 12 - fractionalHour) / FINE_TICK_REACH_HOURS;
      tick(i / 12, layout.hourTickPx * 0.42, 0.55 * nearness);
    }
  }
}

function pushNumbers(items: RenderPlanItem[], options: SlimTopBandPlanOptions): void {
  const { layout, widthPx: width, fractionalHour, readPointXPx, glyphRenderContext } = options;
  const column = width / HOURS;
  const policy = resolveTimezoneStripLetterPolicy(TOP_CHROME_STYLE, options.fontAssetId);
  const label = (hour: number, text: string, alpha: number): HourLabelItems => {
    const labelItems: RenderPlanItem[] = [];
    emitGlyphToRenderPlan(
      createTopBandTextGlyph(text, {
        ...policy,
        fill: paletteRgba("ivory", Number(alpha.toFixed(3))),
        typographyOverrides: { ...policy.typographyOverrides, fontWeight: 400 },
      }),
      {
        cx: tapeHourToX(hour, fractionalHour, width, readPointXPx / width),
        cy: layout.numberCenterYPx,
        size: layout.numberSizePx,
      },
      glyphRenderContext,
      labelItems,
    );
    return { structuralHour0To23: hour, sizePx: layout.numberSizePx, items: labelItems };
  };
  const labels = Array.from({ length: HOURS }, (_, hour) =>
    label(
      hour,
      options.hourLabel(hour),
      NIGHT_NUMBER_ALPHA + (DAY_NUMBER_ALPHA - NIGHT_NUMBER_ALPHA) * dayness(hour),
    ),
  );
  const step = hourLabelStep(labels, column);

  const midnightX = tapeHourToX(0, fractionalHour, width, readPointXPx / width);
  const date = label(
    0,
    slimTopBandMidnightLabel(options.nowMs, options.timeZone, midnightX - readPointXPx > 1e-6),
    0.8,
  );
  const neighbours = [labels[step % HOURS]!, labels[HOURS - step]!];
  if (neighbours.every((neighbour) => adjacentHourLabelsClear(date, neighbour, step * column))) {
    labels[0] = date;
  }

  for (let hour = 0; hour < HOURS; hour += step) {
    for (const item of labels[hour]!.items) {
      if (item.kind !== "text") {
        continue;
      }
      const halfWidth = item.text.length * layout.numberSizePx * 0.5;
      for (const wrap of topBandWrapOffsetsForCenteredExtent(item.x, halfWidth, width)) {
        items.push({ ...item, x: item.x + wrap * width });
      }
    }
  }
}

/** Below the numbers, so an hour passing it stays readable. */
function pushNeedle(items: RenderPlanItem[], options: SlimTopBandPlanOptions): void {
  const { layout, widthPx: width, readPointXPx: x } = options;
  const bottom = layout.heightPx;
  const top = layout.ticksVisible ? bottom - layout.hourTickPx * 1.6 : bottom - layout.hourTickPx * 0.6;
  const core = Math.max(2, layout.hourTickPx * 0.36);
  for (const wrap of topBandWrapOffsetsForCenteredExtent(x, core * 1.5, width)) {
    const cx = x + wrap * width;
    pushVertical(items, cx, top, bottom, TOP_CHROME_STYLE.ticks.presentTimeHaloStroke, core * 2.4);
    pushVertical(items, cx, top, bottom, TOP_CHROME_STYLE.ticks.presentTimeStroke, core);
  }
}

function pushLetters(items: RenderPlanItem[], options: SlimTopBandPlanOptions): void {
  const { layout, widthPx: width } = options;
  const top = layout.heightPx;
  const depth = layout.letterDepthPx;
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
}
