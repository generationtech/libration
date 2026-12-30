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
 * Decides which hour labels a narrow top band can hold. Labels have a minimum readable size, so below some width
 * 24 of them no longer fit; the band then labels every second, third, sixth, or twelfth hour, as a dial does.
 */

import { measureRenderTextWidthPx } from "./renderTextWidth.ts";
import type { RenderPlan } from "./renderPlan/renderPlanTypes.ts";

const HOURS = 24;

/** Every step divides 12, so midnight and noon are always labelled. */
const LABEL_STEPS = [1, 2, 3, 6, 12] as const;

/** Clear space between neighbouring labels, as a fraction of the label size. */
const MIN_GAP_FRAC = 0.3;

/** Generous width for a digit or capital: a row that clears at this width is drawn whole without measuring text. */
const MAX_CHAR_WIDTH_EM = 1;

/** Outlined noon and midnight glyphs are at most this wide, relative to the label size. */
const GLYPH_WIDTH_FRAC = 1.52;

export type HourLabelItems = {
  readonly structuralHour0To23: number;
  readonly sizePx: number;
  readonly items: RenderPlan["items"];
};

function drawnWidthPx(label: HourLabelItems, measureText: boolean): number {
  let width = 0;
  for (const item of label.items) {
    if (item.kind === "rect") {
      width = Math.max(width, item.width);
    } else if (item.kind === "text") {
      width = Math.max(
        width,
        measureText
          ? measureRenderTextWidthPx(item)
          : item.text.length * item.font.sizePx * (MAX_CHAR_WIDTH_EM + Math.max(0, item.letterSpacingEm ?? 0)),
      );
    } else {
      width = Math.max(width, label.sizePx * GLYPH_WIDTH_FRAC);
    }
  }
  return width;
}

function labelsClear(widthByHour: readonly number[], step: number, columnWidthPx: number, gapPx: number): boolean {
  for (let hour = 0; hour < HOURS; hour += step) {
    const next = (hour + step) % HOURS;
    if ((widthByHour[hour]! + widthByHour[next]!) / 2 + gapPx > step * columnWidthPx) {
      return false;
    }
  }
  return true;
}

/** Whether two labels one column apart have clear space between them. */
export function adjacentHourLabelsClear(a: HourLabelItems, b: HourLabelItems, columnWidthPx: number): boolean {
  const gapPx = MIN_GAP_FRAC * Math.max(a.sizePx, b.sizePx);
  return (drawnWidthPx(a, true) + drawnWidthPx(b, true)) / 2 + gapPx <= columnWidthPx;
}

/** The smallest step at which neighbouring labels, `step` columns apart, do not touch. */
export function hourLabelStep(labels: readonly HourLabelItems[], columnWidthPx: number): number {
  const gapPx = MIN_GAP_FRAC * Math.max(0, ...labels.map((label) => label.sizePx));
  const widths = (measureText: boolean): number[] => {
    const byHour = new Array<number>(HOURS).fill(0);
    for (const label of labels) {
      byHour[label.structuralHour0To23] = drawnWidthPx(label, measureText);
    }
    return byHour;
  };
  if (labelsClear(widths(false), 1, columnWidthPx, gapPx)) {
    return 1;
  }
  const measured = widths(true);
  return LABEL_STEPS.find((step) => labelsClear(measured, step, columnWidthPx, gapPx)) ?? 12;
}
