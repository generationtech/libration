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
  effectiveTopBandHourMarkerSelection,
} from "../config/appConfig.ts";
import { resolveEffectiveTopBandHourMarkers } from "../config/topBandHourMarkersResolver.ts";
import { hourMarkerRepresentationSpecForTopBandEffectiveSelection } from "../config/topBandVisualPolicy.ts";
import { defaultFontAssetRegistry } from "../typography/fontAssetRegistry.ts";
import {
  boxedNumberHighlightHalfExtentsFromMarkerContentBox,
  noonHighlighted12SwashGeometryFromMarkerContentBox,
  noonHighlighted12SwashHalfExtentsFromMarkerContentBox,
  tapeNumeralUsesNoonStyleStripHighlight,
  tryEmitNoonMidnightIndicatorDiskContent,
} from "./noonMidnightIndicatorRenderPlan.ts";
import type { RenderPlan } from "./renderPlan/renderPlanTypes.ts";

type PlanItem = RenderPlan["items"][number];

describe("boxedNumberHighlightHalfExtentsFromMarkerContentBox", () => {
  it("scales half extents with marker content box size (layout.size), not hardcoded px", () => {
    const a = boxedNumberHighlightHalfExtentsFromMarkerContentBox(24, "6");
    const b = boxedNumberHighlightHalfExtentsFromMarkerContentBox(48, "6");
    expect(b.halfW).toBeCloseTo(a.halfW * 2, 8);
    expect(b.halfH).toBeCloseTo(a.halfH * 2, 8);
  });

  it("widens for longer labels at the same box size", () => {
    const short = boxedNumberHighlightHalfExtentsFromMarkerContentBox(40, "0");
    const long = boxedNumberHighlightHalfExtentsFromMarkerContentBox(40, "0000");
    expect(long.halfW).toBeGreaterThan(short.halfW);
  });

  it("reserves a broad, low-profile highlighter span behind typical two-digit tape numerals", () => {
    const { halfW, halfH } = boxedNumberHighlightHalfExtentsFromMarkerContentBox(40, "10");
    expect(halfH).toBeCloseTo(40 * 0.3, 8);
    expect(halfW).toBeGreaterThanOrEqual(40 * 0.62);
    expect(halfW / halfH).toBeGreaterThan(1.4);
  });
});

describe("noonHighlighted12SwashGeometryFromMarkerContentBox", () => {
  it("scales with the numeral box and depends on nothing else", () => {
    const a = noonHighlighted12SwashGeometryFromMarkerContentBox(24);
    const b = noonHighlighted12SwashGeometryFromMarkerContentBox(48);
    expect(b.halfW).toBeCloseTo(a.halfW * 2, 8);
    expect(b.extentAboveNumeralAnchor).toBeCloseTo(a.extentAboveNumeralAnchor * 2, 8);
    expect(b.extentBelowNumeralAnchor).toBeCloseTo(a.extentBelowNumeralAnchor * 2, 8);
  });

  it("clears the numeral's ink by the same margin above and below", () => {
    const s = 40;
    const g = noonHighlighted12SwashGeometryFromMarkerContentBox(s);
    expect(g.extentAboveNumeralAnchor - s * 0.4).toBeCloseTo(s * 0.1, 8);
    expect(g.extentBelowNumeralAnchor - s * 0.38).toBeCloseTo(s * 0.1, 8);
  });

  it("is a frame wider than tall, and larger than the box fitted to other hours", () => {
    const s = 40;
    const { halfW, halfH } = noonHighlighted12SwashHalfExtentsFromMarkerContentBox(s);
    const fitted = boxedNumberHighlightHalfExtentsFromMarkerContentBox(s, "06");
    expect(halfW).toBeGreaterThan(halfH * 1.35);
    expect(halfW).toBeGreaterThan(fitted.halfW);
    expect(halfH).toBeGreaterThan(fitted.halfH);
  });

  it("halfExtents helper reports mean vertical half-height for comparisons", () => {
    const s = 48;
    const g = noonHighlighted12SwashGeometryFromMarkerContentBox(s);
    const { halfW, halfH } = noonHighlighted12SwashHalfExtentsFromMarkerContentBox(s);
    expect(halfW).toBeCloseTo(g.halfW, 8);
    expect(halfH).toBeCloseTo((g.extentAboveNumeralAnchor + g.extentBelowNumeralAnchor) / 2, 8);
  });
});

/** Side of the box the numeral fills as drawn; the frame is sized from this, not from the laid-out box alone. */
const drawnBox = (layoutSizePx: number) =>
  layoutSizePx * DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG.hourMarkers.layout.sizeMultiplier;

describe("tryEmitNoonMidnightIndicatorDiskContent", () => {
  it("textWords midnight strip overlay is MID even when resolver displayLabel is MIDNIGHT", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "MIDNIGHT",
        layout: { cx: 0, cy: 0, size: 24 },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    expect(items.some((i) => i.kind === "text" && "text" in i && i.text === "MID")).toBe(true);
    expect(items.some((i) => i.kind === "text" && "text" in i && i.text === "MIDNIGHT")).toBe(false);
  });

  it("returns false for non-text realization even if customization is forced on in the emit args", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "radialLine", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    expect(eff.noonMidnightCustomization).toEqual({ enabled: false });
    const sel = effectiveTopBandHourMarkerSelection(layout);
    const items: PlanItem[] = [];
    expect(
      tryEmitNoonMidnightIndicatorDiskContent(
        {
          realizationKind: "radialLine",
          customization: { enabled: true, expressionMode: "textWords" },
          structuralHour0To23: 0,
          tapeHourLabel: "00",
          displayLabel: "00",
          layout: { cx: 0, cy: 0, size: 24 },
          markerColor: "#223344",
          hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
          effectiveTopBandHourMarkerSelection: sel,
          effectiveTopBandHourMarkers: eff,
        },
        { fontRegistry: defaultFontAssetRegistry },
        items,
      ),
    ).toBe(false);
    expect(items).toHaveLength(0);
  });

  it("forcedTwentyFourHourAnchor uses strip-scale noon swash geometry for non-00/12 tape labels (UTC parity)", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers(layout);
    const sel = effectiveTopBandHourMarkerSelection(layout);
    const items: PlanItem[] = [];
    const sizePx = 22;
    const handled = tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: { enabled: false },
        forcedTwentyFourHourAnchor: { boxedNumberBoxColor: "#808080" },
        structuralHour0To23: 15,
        tapeHourLabel: "15",
        displayLabel: "15",
        layout: { cx: 100, cy: 50, size: sizePx },
        markerColor: "#ffffff",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    expect(handled).toBe(true);
    const highlight = items.find((i) => i.kind === "rect");
    const g = noonHighlighted12SwashGeometryFromMarkerContentBox(drawnBox(sizePx));
    expect(highlight?.kind).toBe("rect");
    if (highlight?.kind === "rect") {
      expect(highlight.width).toBeCloseTo(g.halfW * 2, 5);
      expect(highlight.height).toBeCloseTo(g.extentAboveNumeralAnchor + g.extentBelowNumeralAnchor, 5);
    }
    const narrow = boxedNumberHighlightHalfExtentsFromMarkerContentBox(drawnBox(sizePx), "15");
    expect(g.halfW * 2).toBeGreaterThan(narrow.halfW * 2);
  });

  it("textWords + text realization emits only strip NOON/MID (not resolver MIDNIGHT); no duplicate label path", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const midItems: PlanItem[] = [];
    expect(
      tryEmitNoonMidnightIndicatorDiskContent(
        {
          realizationKind: "text",
          customization: eff.noonMidnightCustomization,
          structuralHour0To23: 0,
          tapeHourLabel: "00",
          displayLabel: "MIDNIGHT",
          layout: { cx: 10, cy: 20, size: 32 },
          markerColor: "#223344",
          hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
          effectiveTopBandHourMarkerSelection: sel,
          effectiveTopBandHourMarkers: eff,
        },
        { fontRegistry: defaultFontAssetRegistry },
        midItems,
      ),
    ).toBe(true);
    expect(midItems.filter((i) => i.kind === "text").map((i) => (i as { text?: string }).text)).toEqual(["MID"]);
    expect(midItems.some((i) => i.kind === "text" && "text" in i && i.text === "MIDNIGHT")).toBe(false);

    const noonItems: PlanItem[] = [];
    expect(
      tryEmitNoonMidnightIndicatorDiskContent(
        {
          realizationKind: "text",
          customization: eff.noonMidnightCustomization,
          structuralHour0To23: 12,
          tapeHourLabel: "12",
          displayLabel: "NOON",
          layout: { cx: 10, cy: 20, size: 32 },
          markerColor: "#223344",
          hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
          effectiveTopBandHourMarkerSelection: sel,
          effectiveTopBandHourMarkers: eff,
        },
        { fontRegistry: defaultFontAssetRegistry },
        noonItems,
      ),
    ).toBe(true);
    expect(noonItems.filter((i) => i.kind === "text").map((i) => (i as { text?: string }).text)).toEqual(["NOON"]);
  });

  it("textWords NOON and MID word overlays use bounded layout fraction vs marker box", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "textWords" },
      },
    });
    const markerSize = 62;
    const noonItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "NOON",
        layout: { cx: 100, cy: 50, size: markerSize },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      noonItems,
    );
    const noonWord = noonItems.find((i) => i.kind === "text" && "text" in i && i.text === "NOON");
    expect(noonWord?.kind === "text").toBe(true);
    if (noonWord?.kind === "text") {
      expect(noonWord.font.sizePx).toBeGreaterThan(0);
      // Smaller than the numerals beside it, at whatever size those are set to.
      expect(noonWord.font.sizePx).toBeLessThanOrEqual(drawnBox(markerSize) * 0.65);
    }

    const midItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "MIDNIGHT",
        layout: { cx: 100, cy: 50, size: markerSize },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      midItems,
    );
    const midWord = midItems.find((i) => i.kind === "text" && "text" in i && i.text === "MID");
    expect(midWord?.kind === "text").toBe(true);
    if (midWord?.kind === "text") {
      if (noonWord?.kind === "text") {
        expect(midWord.font.sizePx).toBeCloseTo(noonWord.font.sizePx, 5);
      }
    }
  });

  it("boxedNumber frames the numeral with a fine outline and a faint tint of the resolved treatment color", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const items: PlanItem[] = [];
    const handled = tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "00",
        layout: { cx: 80, cy: 40, size: 20 },
        markerColor: "#334455",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    expect(handled).toBe(true);
    expect(eff.noonMidnightCustomization.enabled && eff.noonMidnightCustomization.expressionMode === "boxedNumber").toBe(
      true,
    );
    const highlight = items.find((i) => i.kind === "rect");
    expect(highlight).toBeDefined();
    if (highlight && highlight.kind === "rect") {
      // Default row: the accent.
      expect(highlight.fill).toBe("rgba(222, 180, 106, 0.14)");
      expect(highlight.stroke).toBe("rgba(222, 180, 106, 0.7)");
      expect(highlight.strokeWidthPx).toBe(1);
    }
    const rectIdx = items.findIndex((i) => i.kind === "rect");
    const textIdx = items.findIndex((i) => i.kind === "text");
    expect(rectIdx).toBeLessThan(textIdx);
  });

  it("semanticGlyph midnight uses heavier stroke than noon for hollow/stroked parity at strip scale", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "semanticGlyph" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "semanticGlyph" },
      },
    });
    const shared = {
      realizationKind: "text" as const,
      customization: eff.noonMidnightCustomization,
      tapeHourLabel: "12",
      displayLabel: "12",
      layout: { cx: 100, cy: 50, size: 40 },
      markerColor: "#aabbcc",
      hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
      effectiveTopBandHourMarkerSelection: sel,
      effectiveTopBandHourMarkers: eff,
    };
    const noonItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      { ...shared, structuralHour0To23: 12 },
      { fontRegistry: defaultFontAssetRegistry },
      noonItems,
    );
    const midItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      { ...shared, structuralHour0To23: 0, tapeHourLabel: "00", displayLabel: "00" },
      { fontRegistry: defaultFontAssetRegistry },
      midItems,
    );
    const noonP = noonItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    const midP = midItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    expect(noonP?.kind === "path2d").toBe(true);
    expect(midP?.kind === "path2d").toBe(true);
    if (noonP?.kind === "path2d" && midP?.kind === "path2d") {
      expect((midP.strokeWidthPx ?? 0) > (noonP.strokeWidthPx ?? 0)).toBe(true);
    }
  });

  it("semanticGlyph noon uses diamond path (four line segments) and fill+stroke; midnight is stroke-only", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "semanticGlyph" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "semanticGlyph" },
      },
    });
    const noonItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "12",
        layout: { cx: 100, cy: 50, size: 40 },
        markerColor: "#aabbcc",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      noonItems,
    );
    const noonPath = noonItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    expect(noonPath && noonPath.kind === "path2d" && noonPath.pathKind === "descriptor").toBe(true);
    if (noonPath?.kind === "path2d" && noonPath.pathKind === "descriptor") {
      const cmds = noonPath.pathDescriptor.commands;
      expect(cmds.map((c) => c.kind)).toEqual(["moveTo", "lineTo", "lineTo", "lineTo", "closePath"]);
      expect(noonPath.fill).toBeDefined();
      expect(noonPath.stroke).toBeDefined();
      const halfExpect = 40 * 0.74;
      const move = cmds[0];
      expect(move?.kind === "moveTo" && move.y).toBeCloseTo(50 - halfExpect, 5);
    }

    const midItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "00",
        layout: { cx: 100, cy: 50, size: 40 },
        markerColor: "#aabbcc",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      midItems,
    );
    const midPath = midItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    expect(midPath?.kind === "path2d" && midPath.pathKind === "descriptor").toBe(true);
    if (midPath?.kind === "path2d" && midPath.pathKind === "descriptor") {
      expect(midPath.fill).toBeUndefined();
      expect(midPath.stroke).toBeDefined();
      expect(midPath.strokeWidthPx ?? 0).toBeGreaterThanOrEqual(2);
    }
    const glyphTextIdx = noonItems.findIndex((i) => i.kind === "text");
    const glyphPathIdx = noonItems.findIndex((i) => i.kind === "path2d");
    expect(glyphTextIdx).toBeGreaterThan(glyphPathIdx);
    const t = noonItems[glyphTextIdx];
    expect(t?.kind === "text").toBe(true);
    if (t?.kind === "text") {
      expect(t.font.sizePx).toBeGreaterThan(0);
      expect(t.x).toBeCloseTo(100, 5);
      expect(t.y).toBeCloseTo(50, 5);
    }
  });

  it("boxedNumber frame holds the whole two-digit numeral with room at the sides", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const size = 40;
    const tape = "12";
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: tape,
        displayLabel: "12",
        layout: { cx: 0, cy: 0, size },
        markerColor: "#000",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    const highlight = items.find((i) => i.kind === "rect");
    expect(highlight?.kind).toBe("rect");
    const textItem = items.find((i) => i.kind === "text");
    expect(textItem?.kind === "text").toBe(true);
    if (textItem?.kind === "text") {
      expect(textItem.text).toBe("12");
      if (highlight?.kind === "rect") {
        // Two lining figures are about 1.15 em wide and 0.72 em tall in the widest bundled numerals.
        expect(highlight.width).toBeGreaterThan(textItem.font.sizePx * 1.15);
        expect(highlight.height).toBeGreaterThan(textItem.font.sizePx * 0.72);
      }
    }
  });

  it("solarLunarPictogram midnight moon is weighted to balance sun (fill, scale, stroke)", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "solarLunarPictogram" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "solarLunarPictogram" },
      },
    });
    const noonItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "12",
        layout: { cx: 100, cy: 50, size: 40 },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      noonItems,
    );
    const midItems: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "00",
        layout: { cx: 100, cy: 50, size: 40 },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      midItems,
    );
    const noonDisk = noonItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    const moonPath = midItems.find((i) => i.kind === "path2d" && i.pathKind === "descriptor");
    expect(noonDisk?.kind === "path2d" && noonDisk.pathKind === "descriptor").toBe(true);
    expect(moonPath?.kind === "path2d" && moonPath.pathKind === "descriptor").toBe(true);
    if (noonDisk?.kind === "path2d" && moonPath?.kind === "path2d") {
      expect(moonPath.strokeWidthPx).toBeGreaterThanOrEqual(noonDisk.strokeWidthPx ?? 0);
      expect(moonPath.fill?.endsWith("38")).toBe(true);
    }
  });

  it("solarLunarPictogram emits pictogram paths only (no embedded hour numeral text)", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "solarLunarPictogram" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "solarLunarPictogram" },
      },
    });
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "12",
        layout: { cx: 100, cy: 50, size: 24 },
        markerColor: "#223344",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    expect(items.some((i) => i.kind === "text")).toBe(false);
    expect(items.some((i) => i.kind === "path2d" || i.kind === "line")).toBe(true);
  });

  it("boxedNumber tape 00 uses the same noon-style strip swash as 12 (symmetric 24hr anchor + consistent midnight numeral)", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const cx = 50;
    const cy = 30;
    const size = 36;
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 0,
        tapeHourLabel: "00",
        displayLabel: "00",
        layout: { cx, cy, size },
        markerColor: "#000",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    const r = items.find((i): i is Extract<PlanItem, { kind: "rect" }> => i.kind === "rect");
    expect(r?.kind === "rect").toBe(true);
    const g = noonHighlighted12SwashGeometryFromMarkerContentBox(drawnBox(size));
    if (r?.kind === "rect") {
      expect(r.x).toBeCloseTo(cx - g.halfW, 8);
      expect(r.y).toBeCloseTo(cy - g.extentAboveNumeralAnchor, 8);
      expect(r.width).toBeCloseTo(g.halfW * 2, 8);
      expect(r.height).toBeCloseTo(g.extentAboveNumeralAnchor + g.extentBelowNumeralAnchor, 8);
    }
  });

  it("noon boxedNumber 12 frame is centred on the numeral and follows the numeral size setting", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const size = 48;
    const cx = 120;
    const cy = 60;
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "12",
        layout: { cx, cy, size },
        markerColor: "#000",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    const textItem = items.find((i) => i.kind === "text");
    const rects = items.filter((i): i is Extract<PlanItem, { kind: "rect" }> => i.kind === "rect");
    expect(rects.length).toBe(1);
    expect(textItem?.kind === "text").toBe(true);
    const g = noonHighlighted12SwashGeometryFromMarkerContentBox(drawnBox(size));
    const main = rects[0]!;
    expect(main.width).toBeCloseTo(g.halfW * 2, 5);
    expect(main.height).toBeCloseTo(g.extentAboveNumeralAnchor + g.extentBelowNumeralAnchor, 5);
    expect(main.y).toBeCloseTo(cy - g.extentAboveNumeralAnchor, 5);
    if (textItem?.kind === "text") {
      expect(Math.abs(cx - textItem.x)).toBeLessThan(1e-6);
      expect(Math.abs(cy - textItem.y)).toBeLessThan(1e-6);
    }
  });

  it("noon boxedNumber 12 pushes single strip swash rect then text (paint order)", () => {
    const layout = DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG;
    const eff = resolveEffectiveTopBandHourMarkers({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const sel = effectiveTopBandHourMarkerSelection({
      ...layout,
      hourMarkers: {
        ...layout.hourMarkers,
        realization: { kind: "text", fontAssetId: "computer", appearance: {} },
        noonMidnightCustomization: { enabled: true, expressionMode: "boxedNumber" },
      },
    });
    const items: PlanItem[] = [];
    tryEmitNoonMidnightIndicatorDiskContent(
      {
        realizationKind: "text",
        customization: eff.noonMidnightCustomization,
        structuralHour0To23: 12,
        tapeHourLabel: "12",
        displayLabel: "12",
        layout: { cx: 0, cy: 0, size: 32 },
        markerColor: "#445566",
        hourSpec: hourMarkerRepresentationSpecForTopBandEffectiveSelection(sel),
        effectiveTopBandHourMarkerSelection: sel,
        effectiveTopBandHourMarkers: eff,
      },
      { fontRegistry: defaultFontAssetRegistry },
      items,
    );
    const kinds = items.map((i) => i.kind);
    expect(kinds.filter((k) => k === "rect").length).toBe(1);
    expect(kinds[0]).toBe("rect");
    expect(kinds[1]).toBe("text");
    const main = items[0];
    expect(main?.kind === "rect").toBe(true);
    if (main?.kind === "rect") {
      const am = Number(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/.exec(main.fill ?? "")?.[1]);
      expect(am).toBeCloseTo(0.14, 5);
    }
  });
});

describe("tapeNumeralUsesNoonStyleStripHighlight", () => {
  it("includes 00 and 12 for the shared strip-scale highlight path", () => {
    expect(tapeNumeralUsesNoonStyleStripHighlight("00")).toBe(true);
    expect(tapeNumeralUsesNoonStyleStripHighlight("12")).toBe(true);
    expect(tapeNumeralUsesNoonStyleStripHighlight("06")).toBe(false);
  });
});
