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
 * Render-plan builder: bottom instrument layout band (plate) plus lower-left reference-city date/time readouts.
 * Layout matches legacy {@link ../bottomChrome} math; product strings come from {@link BottomInformationBarState}.
 */

import {
  resolveBottomChromeDatePolicy,
  resolveBottomChromeTimePolicy,
} from "../../config/bottomChromeVisualPolicy.ts";
import type { FontAssetId } from "../../typography/fontAssetTypes.ts";
import { createBottomChromeTextGlyph } from "../../glyphs/bottomChromeTextGlyphFromPolicy.ts";
import { BOTTOM_CHROME_STYLE, type BottomChromeColorTokens } from "../../config/bottomChromeStyle";
import { emitGlyphToRenderPlan, type GlyphRenderContext } from "../../glyphs/glyphToRenderPlan.ts";
import type { BottomChromeTextVisualPolicy } from "../../config/bottomChromeVisualPolicy.ts";
import type { BottomInformationBarState } from "../bottomChromeTypes";
import type { RenderPlan, RenderTextShadowStyle } from "./renderPlanTypes";

export type BottomChromeBandRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Row heights in em. The clock's figures have no descenders, so its row is tighter than its type size. */
const CLOCK_ROW_HEIGHT_EM = 0.92;
const SECONDARY_ROW_HEIGHT_EM = 1.4;
/** Air between the clock and the line above it. */
const CLOCK_GAP_EM = 0.4;
const NOTICE_GAP_EM = 0.1;

function sideReadoutShadowFromStyle(): RenderTextShadowStyle {
  const O = BOTTOM_CHROME_STYLE.overlay;
  return {
    color: O.sideReadoutTextShadowColor,
    blurPx: O.sideReadoutTextShadowBlurPx,
    offsetXPx: O.sideReadoutTextShadowOffsetXPx,
    offsetYPx: O.sideReadoutTextShadowOffsetYPx,
  };
}

/** Role sizing/weight from policy; face comes from the global product default font. */
function withInheritedProductFontFace(
  policy: BottomChromeTextVisualPolicy,
  productDefaultFontAssetId: FontAssetId,
): BottomChromeTextVisualPolicy {
  return {
    ...policy,
    typographyOverrides: {
      ...policy.typographyOverrides,
      fontAssetId: productDefaultFontAssetId,
    },
  };
}

type ReadoutTypography = { primaryTimePx: number; secondaryReadoutPx: number };

type ReadoutRow = { text: string; isClock: boolean; sizePx: number; topPx: number; heightPx: number };

/**
 * The stack stands on the bottom of the band and grows upwards: clock, then date, then notices above it. The clock
 * therefore never moves when a notice comes or goes. Rows are listed from the bottom up.
 */
function readoutRows(
  lines: BottomInformationBarState["bottomHudReadoutLines"],
  { primaryTimePx, secondaryReadoutPx }: ReadoutTypography,
  bottomPx: number,
): ReadoutRow[] {
  const time = lines.filter((row) => row.role === "time");
  const date = lines.filter((row) => row.role === "date");
  const notices = lines.filter((row) => row.role === "eclipse" || row.role === "eventNotice");
  const rows: ReadoutRow[] = [];
  let edgePx = bottomPx;
  const stack = (group: typeof lines, isClock: boolean): void => {
    const sizePx = isClock ? primaryTimePx : secondaryReadoutPx;
    const heightPx = sizePx * (isClock ? CLOCK_ROW_HEIGHT_EM : SECONDARY_ROW_HEIGHT_EM);
    for (const { text } of [...group].reverse()) {
      edgePx -= heightPx;
      rows.push({ text, isClock, sizePx, topPx: edgePx, heightPx });
    }
  };
  stack(time, true);
  if (time.length > 0) {
    edgePx -= secondaryReadoutPx * CLOCK_GAP_EM;
  }
  stack(date, false);
  if (notices.length > 0 && time.length + date.length > 0) {
    edgePx -= secondaryReadoutPx * NOTICE_GAP_EM;
  }
  stack(notices, false);
  return rows;
}

/** Top edge of the readouts, or the bottom of the band when there are none. */
export function bottomReadoutTopPx(
  lines: BottomInformationBarState["bottomHudReadoutLines"],
  typography: ReadoutTypography,
  bottomPx: number,
): number {
  return readoutRows(lines, typography, bottomPx).pop()?.topPx ?? bottomPx;
}

/**
 * Full bottom-band overlay: resolved band plate (structural rect) then lower-left readouts.
 * Band fill defaults to transparent so the map-backed appearance matches the pre–Phase 2 text-only path.
 */
export function buildBottomChromeBandRenderPlan(options: {
  viewportWidthPx: number;
  bottomBand: BottomChromeBandRect;
  ib: BottomInformationBarState;
  typography: { microLabelPx: number; primaryTimePx: number; secondaryReadoutPx: number };
  colors?: BottomChromeColorTokens;
  /** Overrides default band plate fill (e.g. in tests). */
  bandPlateFill?: string;
  /** Bundled fonts + typography resolution for {@link TextGlyph} emission. */
  glyphRenderContext: GlyphRenderContext;
  /** Global default bundled font (roles keep weight/spacing; face inherits this id). */
  productDefaultFontAssetId: FontAssetId;
}): RenderPlan {
  const colors = options.colors ?? BOTTOM_CHROME_STYLE.colors;
  const O = BOTTOM_CHROME_STYLE.overlay;
  const padX = options.ib.bottomChromeLayout.horizontalPaddingPx;
  const shadow = sideReadoutShadowFromStyle();
  const band = options.bottomBand;
  const plateFill = options.bandPlateFill ?? O.bottomInstrumentBandPlateFill;
  const gctx = options.glyphRenderContext;

  const pid = options.productDefaultFontAssetId;
  const timePolicy = withInheritedProductFontFace(resolveBottomChromeTimePolicy(colors), pid);
  const datePolicy = withInheritedProductFontFace(resolveBottomChromeDatePolicy(colors), pid);

  const items: RenderPlan["items"] = [
    {
      kind: "rect" as const,
      x: band.x,
      y: band.y,
      width: band.width,
      height: band.height,
      fill: plateFill,
    },
  ];

  for (const row of readoutRows(options.ib.bottomHudReadoutLines, options.typography, band.y + band.height)) {
    const policy = row.isClock ? timePolicy : datePolicy;
    emitGlyphToRenderPlan(
      createBottomChromeTextGlyph(row.text.length > 0 ? row.text : "\u00a0", policy, { textAlign: "left", shadow }),
      { cx: padX, cy: row.topPx + row.heightPx / 2, size: row.sizePx },
      gctx,
      items,
    );
  }

  return { items };
}
