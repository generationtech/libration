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
import { DEFAULT_DISPLAY_TIME_CONFIG, type DisplayChromeLayoutConfig } from "../../config/appConfig.ts";
import { defaultFontAssetRegistry } from "../../config/chromeTypography.ts";
import { paletteRgba } from "../../config/visualPalette.ts";
import { createTimeContext } from "../../core/time.ts";
import { buildDisplayChromeState } from "../displayChrome.ts";
import type { RenderPlanItem, RenderTextItem } from "./renderPlanTypes.ts";
import {
  buildSlimTopBandRenderPlan,
  resolveSlimTopBandLayout,
  slimTopBandMidnightLabel,
  type SlimTopBandPlanOptions,
} from "./slimTopBandPlan.ts";

const LAYOUT = resolveSlimTopBandLayout({
  viewportHeightPx: 1080,
  sizeMultiplier: 1,
  numbersVisible: true,
  ticksVisible: true,
  lettersVisible: true,
});

function plan(overrides: Partial<SlimTopBandPlanOptions> = {}): readonly RenderPlanItem[] {
  return buildSlimTopBandRenderPlan({
    layout: LAYOUT,
    widthPx: 1920,
    nowMs: Date.UTC(2030, 5, 15, 12, 24),
    timeZone: "America/New_York",
    fractionalHour: 8.4,
    readPointXPx: 512,
    hourLabel: (hour) => String(hour).padStart(2, "0"),
    letters: [
      { letter: "S", centerX: 520, active: true },
      { letter: "R", centerX: 600, active: false },
    ],
    fontAssetId: "zeroes-one" as SlimTopBandPlanOptions["fontAssetId"],
    glyphRenderContext: { fontRegistry: defaultFontAssetRegistry },
    ...overrides,
  }).items;
}

const texts = (items: readonly RenderPlanItem[]): RenderTextItem[] =>
  items.filter((item): item is RenderTextItem => item.kind === "text");

const chromeState = (layout: Partial<DisplayChromeLayoutConfig>, height = 1080) =>
  buildDisplayChromeState({
    time: createTimeContext(Date.UTC(2030, 5, 15, 12), 0, false),
    viewport: { width: 1920, height, devicePixelRatio: 1 },
    frame: { frameNumber: 0, now: 0, deltaMs: 0 },
    displayTime: DEFAULT_DISPLAY_TIME_CONFIG,
    displayChromeLayout: layout,
  });

describe("slim top band", () => {
  it("is the default and takes about a third of the full band's height", () => {
    const slim = chromeState({}).topBand.height;
    expect(slim).toBe(32);
    expect(slim).toBeLessThan(chromeState({ topBandStyle: "full" }).topBand.height * 0.4);
  });

  it("follows its size setting and gives back the height of hidden parts", () => {
    const height = (layout: Partial<DisplayChromeLayoutConfig>) => chromeState(layout).topBand.height;
    expect(height({ slimTopBandSizeMultiplier: 2 })).toBe(65);
    expect(height({ tickTapeVisible: false })).toBeLessThan(height({}));
    // The zone letters lie over the map, so they never cost it any height.
    expect(height({ timezoneLetterRowVisible: false })).toBe(height({}));
    expect(chromeState({ timezoneLetterRowVisible: false }).slimTopBand?.letterDepthPx).toBe(0);
  });

  it("slides the hours so that the needle reads the time", () => {
    const eight = texts(plan()).find((item) => item.text === "08")!;
    const nine = texts(plan()).find((item) => item.text === "09")!;
    expect((512 - eight.x) / (nine.x - eight.x)).toBeCloseTo(0.4, 6);
    const needle = plan().filter(
      (item) => item.kind === "line" && item.x1 === 512 && item.stroke === paletteRgba("brass", 1),
    );
    expect(needle).toHaveLength(1);
  });

  it("writes noon brighter than the small hours", () => {
    const alpha = (label: string) =>
      Number(/([\d.]+)\)$/.exec(texts(plan()).find((item) => item.text === label)!.fill)![1]);
    expect(alpha("12")).toBeGreaterThan(alpha("06"));
    expect(alpha("06")).toBeGreaterThan(alpha("02"));
  });

  it("puts the date that starts there at midnight, on whichever side of the needle it lies", () => {
    const now = Date.UTC(2030, 5, 15, 12);
    expect(slimTopBandMidnightLabel(now, "America/New_York", true)).toBe("Jun 16");
    expect(slimTopBandMidnightLabel(now, "America/New_York", false)).toBe("Jun 15");
    // Already the 16th there.
    expect(slimTopBandMidnightLabel(now, "Pacific/Kiritimati", true)).toBe("Jun 17");
    expect(texts(plan()).some((item) => item.text === "Jun 16")).toBe(true);
    expect(texts(plan()).some((item) => item.text === "00")).toBe(false);
    // Before the wrap, the midnight to the west is the one that began today.
    const early = plan({ fractionalHour: 2, nowMs: Date.UTC(2030, 5, 15, 6) });
    expect(texts(early).some((item) => item.text === "Jun 15")).toBe(true);
  });

  it("drops hours and the date before they crowd on a phone", () => {
    const labels = texts(plan({ widthPx: 390, readPointXPx: 104, letters: [] })).map((item) => item.text);
    expect(new Set(labels).size).toBeLessThan(24);
    expect(labels.some((label) => label.startsWith("Jun"))).toBe(false);
  });

  it("draws the finest ticks only around the needle", () => {
    const fine = plan().filter(
      (item) => item.kind === "line" && item.y1 !== item.y2 && item.y2 - item.y1 < LAYOUT.hourTickPx * 0.5,
    );
    expect(fine.length).toBeGreaterThan(10);
    for (const item of fine) {
      expect(Math.abs((item as { x1: number }).x1 - 512)).toBeLessThanOrEqual(121);
    }
  });

  it("marks the zone of the reference meridian", () => {
    const [s, r] = ["S", "R"].map((letter) => texts(plan()).find((item) => item.text === letter)!);
    expect(s!.fill).toBe(paletteRgba("brass", 1));
    expect(r!.fill).not.toBe(s!.fill);
    expect(s!.y).toBeGreaterThan(LAYOUT.heightPx);
  });
});
