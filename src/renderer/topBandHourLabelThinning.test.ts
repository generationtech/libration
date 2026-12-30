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
import { DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG, effectiveTopBandHourMarkerSelection } from "../config/appConfig.ts";
import { loadBundledFontAssetRegistry } from "../config/chromeTypography.ts";
import type { RenderRectItem, RenderTextItem } from "./renderPlan/renderPlanTypes.ts";
import {
  buildFullUtcTopBandHourDiskFixture,
  effectiveTopBandHourMarkersForLayout,
} from "./renderPlan/topBandInDiskHourMarkers.test-utils.ts";
import { buildTopBandCircleBandHourStackRenderPlan } from "./renderPlan/topBandCircleBandHourStackPlan.ts";
import { hourLabelStep } from "./topBandHourLabelThinning.ts";

const boxes = (widthPx: number) =>
  Array.from({ length: 24 }, (_, hour) => ({
    structuralHour0To23: hour,
    sizePx: 10,
    items: [{ kind: "rect", x: 0, y: 0, width: widthPx, height: 10, fill: "#000" } satisfies RenderRectItem],
  }));

describe("hourLabelStep", () => {
  it.each([
    [80, 1],
    [23, 1],
    [22, 2],
    [11, 3],
    [5, 6],
    [3, 12],
    [0.5, 12],
  ])("for 20 px labels in %s px columns labels every %s hours", (columnWidthPx, step) => {
    expect(hourLabelStep(boxes(20), columnWidthPx)).toBe(step);
  });

  it("counts a wide noon label only against its neighbours", () => {
    const labels = boxes(10);
    labels[12] = { ...labels[12]!, items: [{ ...labels[12]!.items[0]!, width: 30 }] };
    expect(hourLabelStep(labels, 23)).toBe(1);
    expect(hourLabelStep(labels, 22)).toBe(2);
  });
});

/** Label extents in the hour row as drawn, west to east. */
function drawnLabels(widthPx: number, topBandMode?: "utc24") {
  const f = buildFullUtcTopBandHourDiskFixture({ widthPx, nowMs: Date.UTC(2026, 5, 15, 9, 20) });
  const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
  const plan = buildTopBandCircleBandHourStackRenderPlan({
    ...f,
    topBandOriginXPx: 0,
    topBandMode,
    readPointX: widthPx / 2,
    nowMs: f.referenceNowMs,
    effectiveTopBandHourMarkerSelection: effectiveTopBandHourMarkerSelection(layout),
    effectiveTopBandHourMarkers: effectiveTopBandHourMarkersForLayout(layout),
    glyphRenderContext: { fontRegistry: loadBundledFontAssetRegistry() },
  });
  const texts = plan.items.filter((i): i is RenderTextItem => i.kind === "text");
  const rects = plan.items.filter((i): i is RenderRectItem => i.kind === "rect");
  return texts
    .filter((t) => /^\d+$/.test(t.text))
    .map((t) => {
      const box = rects.find((r) => r.width < widthPx / 2 && Math.abs(r.x + r.width / 2 - t.x) < 0.01);
      const width = Math.max(box?.width ?? 0, t.text.length * t.font.sizePx * 0.56);
      return { hour: Number(t.text), minX: t.x - width / 2, maxX: t.x + width / 2 };
    })
    .sort((a, b) => a.minX - b.minX);
}

describe("hour labels on the top band", () => {
  it("labels all 24 hours on a wide screen", () => {
    expect(new Set(drawnLabels(1920).map((l) => l.hour)).size).toBe(24);
  });

  it.each([320, 390, 600, 800, 1280])("never overlap at %s px, and keep midnight and noon", (widthPx) => {
    const labels = drawnLabels(widthPx);
    for (let i = 1; i < labels.length; i += 1) {
      expect(labels[i]!.minX).toBeGreaterThan(labels[i - 1]!.maxX);
    }
    const hours = labels.map((l) => l.hour);
    expect(hours).toContain(0);
    expect(hours).toContain(12);
  });

  it("in UTC mode keep the hours either side of the current one only where they fit", () => {
    expect(drawnLabels(1920, "utc24").map((l) => l.hour)).toEqual([8, 9, 10]);
    expect(drawnLabels(390, "utc24").map((l) => l.hour)).toEqual([9]);
  });
});
