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

import { describe, expect, it } from "vitest";
import {
  DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
  DEFAULT_DISPLAY_TIME_CONFIG,
  type DisplayChromeLayoutConfig,
} from "../../config/appConfig.ts";
import { defaultFontAssetRegistry } from "../../config/chromeTypography.ts";
import { paletteRgba } from "../../config/visualPalette.ts";
import { createTimeContext } from "../../core/time.ts";
import { buildDisplayChromeState, renderDisplayChrome } from "../displayChrome.ts";
import type { RenderLineItem, RenderPlanItem, RenderTextItem } from "./renderPlanTypes.ts";
import {
  buildHourRowTicksRenderPlan,
  buildSlimTopBandLettersRenderPlan,
  hourMarkerSpans,
  keepBoxesInsideRow,
  resolveSlimTopBandLayout,
  type HourMarkerSpan,
} from "./slimTopBandPlan.ts";

const VIEWPORT = { width: 1920, height: 1080, devicePixelRatio: 1 };

const chromeState = (layout: Partial<DisplayChromeLayoutConfig>) =>
  buildDisplayChromeState({
    time: createTimeContext(Date.UTC(2030, 5, 15, 12), 0, false),
    viewport: VIEWPORT,
    frame: { frameNumber: 0, now: 0, deltaMs: 0 },
    displayTime: DEFAULT_DISPLAY_TIME_CONFIG,
    displayChromeLayout: layout,
  });

const withHourMarkerSize = (sizeMultiplier: number): Partial<DisplayChromeLayoutConfig> => {
  const { hourMarkers } = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
  return { hourMarkers: { ...hourMarkers, layout: { ...hourMarkers.layout, sizeMultiplier } } };
};

type Drawn = { kind: "text"; text: string } | { kind: "line"; stroke: unknown; x: number; y1: number; y2: number };

/** Texts and vertical lines in the order they reach the canvas. */
function drawn(layout: Partial<DisplayChromeLayoutConfig>): Drawn[] {
  const calls: Drawn[] = [];
  const state: Record<PropertyKey, unknown> = {};
  let from: [number, number] = [0, 0];
  let to: [number, number] = [0, 0];
  const methods: Record<PropertyKey, unknown> = {
    fillText: (text: string) => calls.push({ kind: "text", text }),
    moveTo: (x: number, y: number) => (from = [x, y]),
    lineTo: (x: number, y: number) => (to = [x, y]),
    stroke: () => {
      if (from[0] === to[0] && from[1] !== to[1]) {
        calls.push({ kind: "line", stroke: state.strokeStyle, x: from[0], y1: from[1], y2: to[1] });
      }
    },
    measureText: (text: string) => ({ width: text.length * 8 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  const ctx = new Proxy(state, {
    get: (target, key) => methods[key] ?? target[key] ?? (() => undefined),
  }) as unknown as CanvasRenderingContext2D;
  renderDisplayChrome(ctx, chromeState(layout), VIEWPORT);
  return calls;
}

const COLUMN = 80;
const ROW = 40;
const every = (step: number) => Array.from({ length: Math.round(1920 / step) }, (_, i) => i * step);

function ticks(markerSpans: readonly HourMarkerSpan[], widthPx = 1920): RenderLineItem[] {
  const scale = widthPx / 1920;
  const xs = (step: number) => every(step).map((x) => x * scale);
  return buildHourRowTicksRenderPlan({
    widthPx,
    rowHeightPx: ROW,
    middleYPx: 18,
    markerSpans,
    hourXs: [...xs(COLUMN), widthPx],
    quarterXs: xs(COLUMN / 4).filter((_, i) => i % 4 !== 0),
    minorXs: xs(COLUMN / 12).filter((_, i) => i % 3 !== 0),
    hourStroke: "hour",
    quarterStroke: "quarter",
    minorStroke: "minor",
    strokeWidthPx: 1,
  }).items as RenderLineItem[];
}

const markersOfHalfWidth = (half: number): HourMarkerSpan[] =>
  // The first hour also shows at the right edge.
  [...every(COLUMN), 1920].map((x) => ({ minX: x - half, maxX: x + half }));

describe("slim top band", () => {
  it("is the default, without the full band's tick and letter rows, and sized by its hour markers", () => {
    const height = (layout: Partial<DisplayChromeLayoutConfig>) => chromeState(layout).topBand.height;
    const letters = { timezoneLetterRowVisible: true };
    expect(height({ ...letters, topBandStyle: "full" }) - height(letters)).toBeGreaterThan(40);
    expect(height(withHourMarkerSize(1.8))).toBeGreaterThan(height({}));
    // The ticks share the hours' row and the letters lie over the map, so neither costs any height.
    expect(height({ tickTapeVisible: false })).toBe(height({}));
    expect(height(letters)).toBe(height({}));
    expect(chromeState(letters).slimTopBand?.letterDepthPx).toBeGreaterThan(0);
    // They are off unless turned on.
    expect(chromeState({}).slimTopBand?.letterDepthPx).toBe(0);
  });

  it("keeps a row for the ticks when the hours are hidden", () => {
    const { hourMarkers } = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const hidden = { hourMarkers: { ...hourMarkers, indicatorEntriesAreaVisible: false } };
    expect(chromeState(hidden).topBand.height).toBeGreaterThan(10);
  });

  it("stands ticks only in the gaps between hour markers", () => {
    const spans = markersOfHalfWidth(14);
    const items = ticks(spans);
    expect(items.length).toBeGreaterThan(24 * 5);
    for (const { x1 } of items) {
      expect(spans.some(({ minX, maxX }) => x1 >= minX && x1 <= maxX)).toBe(false);
    }
    expect(items.some((item) => item.stroke === "hour")).toBe(false);
  });

  it("loses more ticks to larger markers, and marks an hour that has none", () => {
    expect(ticks(markersOfHalfWidth(26)).length).toBeLessThan(ticks(markersOfHalfWidth(14)).length);
    const everyOther = markersOfHalfWidth(26).filter((_, hour) => hour % 2 === 0);
    expect(ticks(everyOther).filter((item) => item.stroke === "hour")).toHaveLength(12);
  });

  it("centers ticks on the numbers and drops the fine ones where they would run together", () => {
    for (const { y1, y2 } of ticks([])) {
      expect(Math.abs((y1 + y2) / 2 - 18)).toBeLessThanOrEqual(0.5);
    }
    expect(ticks([], 390).every((item) => item.stroke === "hour")).toBe(true);
  });

  it("measures texts and boxes, and takes the caller's word for pictures", () => {
    const text = { kind: "text", text: "12", x: 100, y: 0, font: { sizePx: 20 } } as unknown as RenderTextItem;
    const row = { kind: "rect", x: 0, y: 0, width: 1920, height: ROW } as RenderPlanItem;
    const box = { ...row, x: 300, width: 40 } as RenderPlanItem;
    const spans = hourMarkerSpans([row, text, box], 1920, { centerXs: [5], halfWidthPx: 10 });
    expect(spans).toHaveLength(4);
    expect((spans[0]!.minX + spans[0]!.maxX) / 2).toBeCloseTo(100, 6);
    expect(spans[1]).toEqual({ minX: 300, maxX: 340 });
    // The picture at the left edge also shows at the right one.
    expect(spans.slice(2)).toEqual(
      expect.arrayContaining([
        { minX: -5, maxX: 15 },
        { minX: 1915, maxX: 1935 },
      ]),
    );
  });

  it("keeps tall boxes off the map without touching the row itself", () => {
    const row = { kind: "rect", x: 0, y: 0, width: 1920, height: ROW } as RenderPlanItem;
    const box = { ...row, x: 300, y: -4, width: 40, height: 60 } as RenderPlanItem;
    expect(keepBoxesInsideRow([row, box], 1920, 0, ROW)).toEqual([row, { ...box, y: 1, height: ROW - 2 }]);
  });

  it("moves the present-time tick across the whole row, in front of the hours", () => {
    const calls = drawn({});
    const height = chromeState({}).topBand.height;
    const lastHour = calls.map((call) => call.kind === "text" && /^\d+$/.test(call.text)).lastIndexOf(true);
    const needle = calls.findIndex((call) => call.kind === "line" && call.y2 - call.y1 >= height - 2);
    expect(lastHour).toBeGreaterThan(-1);
    expect(needle).toBeGreaterThan(lastHour);
  });

  it("draws the hours and the present-time tick, and no others, with the ticks hidden", () => {
    const lines = (layout: Partial<DisplayChromeLayoutConfig>) =>
      drawn(layout)
        .filter((call) => call.kind === "line")
        // Borders at the sides of the band and the map.
        .filter((line) => line.x > 2 && line.x < 1918);
    expect(lines({}).length).toBeGreaterThan(50);
    expect(new Set(lines({ tickTapeVisible: false }).map((line) => line.x)).size).toBe(1);
  });

  it("marks the zone of the reference meridian, below the band", () => {
    const { items } = buildSlimTopBandLettersRenderPlan({
      layout: resolveSlimTopBandLayout({ viewportHeightPx: 1080, lettersVisible: true }),
      widthPx: 1920,
      topPx: ROW,
      letters: [
        { letter: "S", centerX: 520, active: true },
        { letter: "R", centerX: 600, active: false },
      ],
      fontAssetId: "zeroes-one",
      glyphRenderContext: { fontRegistry: defaultFontAssetRegistry },
    });
    const [s, r] = items.filter((item): item is RenderTextItem => item.kind === "text");
    expect(s!.fill).toBe(paletteRgba("brass", 1));
    expect(r!.fill).not.toBe(s!.fill);
    expect(s!.y).toBeGreaterThan(ROW);
  });
});
