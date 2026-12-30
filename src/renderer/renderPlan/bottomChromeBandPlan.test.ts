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
import { loadBundledFontAssetRegistry } from "../../config/chromeTypography";
import { resolveBottomChromeDatePolicy, resolveBottomChromeTimePolicy } from "../../config/bottomChromeVisualPolicy";
import { BOTTOM_CHROME_STYLE } from "../../config/bottomChromeStyle";
import { computeBottomChromeLayout } from "../bottomChromeLayout";
import { resolveBottomChromeTypography } from "../bottomChrome";
import type { BottomInformationBarState } from "../bottomChromeTypes";
import { bottomReadoutTopPx, buildBottomChromeBandRenderPlan } from "./bottomChromeBandPlan";
import { DEFAULT_TOP_BAND_TEXT_HOUR_MARKER_FONT_ASSET_ID } from "../../config/appConfig";

const GLYPH_CTX = { fontRegistry: loadBundledFontAssetRegistry() };
const PRODUCT_FONT = DEFAULT_TOP_BAND_TEXT_HOUR_MARKER_FONT_ASSET_ID;

function sampleInformationBar(vw: number): BottomInformationBarState {
  const layout = computeBottomChromeLayout(vw);
  return {
    bottomHudReadoutLines: [
      { role: "date", text: "Monday, April 7, 2026" },
      { role: "time", text: "3:45:00 PM" },
    ],
    bottomChromeLayout: layout,
  };
}

describe("buildBottomChromeBandRenderPlan", () => {
  it("emits band plate then the clock and the date above it, left-aligned (same x, no labels)", () => {
    const vw = 960;
    const ib = sampleInformationBar(vw);
    const typo = resolveBottomChromeTypography(vw);
    const bottomBand = { x: 0, y: 900, width: vw, height: 56 };
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib,
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });

    expect(plan.items.length).toBeGreaterThanOrEqual(3);
    const [plate, ...texts] = plan.items;
    expect(plate.kind).toBe("rect");
    if (plate.kind === "rect") {
      expect(plate.x).toBe(bottomBand.x);
      expect(plate.y).toBe(bottomBand.y);
      expect(plate.width).toBe(bottomBand.width);
      expect(plate.height).toBe(bottomBand.height);
      expect(plate.fill).toBe(BOTTOM_CHROME_STYLE.overlay.bottomInstrumentBandPlateFill);
    }

    const textItems = texts.filter((it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text");
    expect(textItems.map((t) => t.text)).toEqual(["3:45:00 PM", "Monday, April 7, 2026"]);
    expect(textItems[1]!.y).toBeLessThan(textItems[0]!.y);
    expect(textItems[0]!.textAlign).toBe("left");
    expect(textItems[0]!.x).toBe(ib.bottomChromeLayout.horizontalPaddingPx);

    const colors = BOTTOM_CHROME_STYLE.colors;
    const timePolicy = resolveBottomChromeTimePolicy(colors);
    const datePolicy = resolveBottomChromeDatePolicy(colors);
    expect(textItems[0]!.fill).toBe(timePolicy.fill);
    expect(textItems[1]!.fill).toBe(datePolicy.fill);
    expect(textItems[1]!.x).toBe(ib.bottomChromeLayout.horizontalPaddingPx);
  });

  it("uses nbsp when a stack line is empty", () => {
    const vw = 640;
    const layout = computeBottomChromeLayout(vw);
    const ib: BottomInformationBarState = {
      bottomHudReadoutLines: [{ role: "date", text: "" }],
      bottomChromeLayout: layout,
    };
    const typo = resolveBottomChromeTypography(vw);
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand: { x: 0, y: 0, width: vw, height: 48 },
      ib,
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const text = plan.items[1];
    expect(text.kind).toBe("text");
    if (text.kind === "text") {
      expect(text.text).toBe("\u00a0");
    }
  });

  it("positions stack lines with increasing y downward in the band", () => {
    const vw = 800;
    const ib = sampleInformationBar(vw);
    const typo = resolveBottomChromeTypography(vw);
    const bottomBand = { x: 0, y: 400, width: vw, height: 72 };
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib,
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const ys = plan.items
      .filter((it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text")
      .map((it) => it.y);
    const uniqueY = [...new Set(ys)].sort((a, b) => a - b);
    for (let i = 1; i < uniqueY.length; i += 1) {
      expect(uniqueY[i]).toBeGreaterThan(uniqueY[i - 1]!);
    }
  });

  it("stands the clock on the bottom of the band with the date close above it", () => {
    const vw = 1920;
    const typo = resolveBottomChromeTypography(vw);
    const bottomBand = { x: 0, y: 970, width: vw, height: 78 };
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib: sampleInformationBar(vw),
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const [time, date] = plan.items.filter(
      (it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text",
    );
    const bandBottom = bottomBand.y + bottomBand.height;
    expect(time!.y).toBeLessThan(bandBottom);
    expect(time!.y).toBeGreaterThan(bandBottom - typo.primaryTimePx);
    // The rows neither overlap nor drift apart.
    const gap = time!.y - date!.y;
    expect(gap).toBeGreaterThan((typo.primaryTimePx * 0.75 + typo.secondaryReadoutPx) / 2);
    expect(gap).toBeLessThan(typo.primaryTimePx + typo.secondaryReadoutPx);
  });

  it("allows overriding band plate fill without affecting text items", () => {
    const vw = 480;
    const ib = sampleInformationBar(vw);
    const typo = resolveBottomChromeTypography(vw);
    const bottomBand = { x: 2, y: 100, width: vw - 4, height: 40 };
    const customFill = "rgba(2, 14, 38, 0.12)";
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib,
      typography: typo,
      bandPlateFill: customFill,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const plate = plan.items[0];
    expect(plate.kind).toBe("rect");
    if (plate.kind === "rect") {
      expect(plate.fill).toBe(customFill);
    }
  });

  it("keeps the clock and date still when eclipse status is added, and places the status above them", () => {
    const vw = 800;
    const typo = resolveBottomChromeTypography(vw);
    const bh = 72;
    const bottomBand = { x: 0, y: 400, width: vw, height: bh };
    const without = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib: sampleInformationBar(vw),
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const layout = computeBottomChromeLayout(vw);
    const withStatus = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand,
      ib: {
        bottomHudReadoutLines: [
          { role: "date", text: "Monday, April 7, 2026" },
          { role: "time", text: "3:45:00 PM" },
          { role: "eclipse", text: "Eclipse not visible from Knoxville" },
        ],
        bottomChromeLayout: layout,
      },
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const withoutTexts = without.items.filter(
      (it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text",
    );
    const withTexts = withStatus.items.filter(
      (it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text",
    );
    expect(withoutTexts).toHaveLength(2);
    expect(withTexts).toHaveLength(3);
    expect(withTexts[0]!.y).toBe(withoutTexts[0]!.y);
    expect(withTexts[1]!.y).toBe(withoutTexts[1]!.y);
    expect(withTexts[2]!.text).toBe("Eclipse not visible from Knoxville");
    expect(withTexts[1]!.y - withTexts[2]!.y).toBeGreaterThan(withTexts[2]!.font.sizePx);
    expect(withTexts[2]!.font.sizePx).toBeLessThan(withTexts[0]!.font.sizePx);
  });

  it("reports the top of the readouts, higher with each line stacked on the clock", () => {
    const typo = resolveBottomChromeTypography(800);
    const [date, time] = sampleInformationBar(800).bottomHudReadoutLines;
    const clockOnly = bottomReadoutTopPx([time!], typo, 472);
    const withDate = bottomReadoutTopPx([date!, time!], typo, 472);
    const withStatus = bottomReadoutTopPx(
      [date!, time!, { role: "eclipse", text: "Eclipse not visible from Knoxville" }],
      typo,
      472,
    );
    expect(clockOnly).toBeLessThan(472);
    expect(withDate).toBeLessThan(clockOnly);
    expect(withStatus).toBeLessThan(withDate);
    expect(bottomReadoutTopPx([], typo, 472)).toBe(472);
  });

  it("omits the eclipse row when status is absent", () => {
    const vw = 800;
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand: { x: 0, y: 400, width: vw, height: 72 },
      ib: sampleInformationBar(vw),
      typography: resolveBottomChromeTypography(vw),
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const texts = plan.items.filter(
      (it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text",
    );
    expect(texts.map((t) => t.text)).toEqual(["3:45:00 PM", "Monday, April 7, 2026"]);
  });

  it("sets the clock large and the date small", () => {
    const vw = 700;
    const ib = sampleInformationBar(vw);
    const typo = resolveBottomChromeTypography(vw);
    const plan = buildBottomChromeBandRenderPlan({
      viewportWidthPx: vw,
      bottomBand: { x: 0, y: 0, width: vw, height: 64 },
      ib,
      typography: typo,
      glyphRenderContext: GLYPH_CTX,
      productDefaultFontAssetId: PRODUCT_FONT,
    });
    const sizes = plan.items
      .filter((it): it is Extract<typeof it, { kind: "text" }> => it.kind === "text")
      .map((it) => it.font.sizePx);
    expect(sizes).toEqual([typo.primaryTimePx, typo.secondaryReadoutPx]);
  });
});
