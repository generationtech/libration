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
 * Text realization adapter: laid-out semantic top-band hour-disk text → existing hour-marker text glyph →
 * {@link RenderPlan} items (typography from selection; fill from {@link EffectiveTopBandHourMarkers} resolution).
 */

import type { EffectiveTopBandHourMarkerSelection } from "../config/appConfig.ts";
import {
  hourMarkerRepresentationSpecForTopBandEffectiveSelection,
  resolveTopBandHourMarkerTextTypographyOverridesFromEffectiveSelection,
} from "../config/topBandVisualPolicy.ts";
import type { LaidOutSemanticTopBandHourTextMarker } from "../config/topBandHourMarkersLayout.ts";
import type { EffectiveTopBandHourMarkers } from "../config/topBandHourMarkersTypes.ts";
import { createHourMarkerGlyph } from "../glyphs/glyphFactory.ts";
import { emitGlyphToRenderPlan, type GlyphRenderContext } from "../glyphs/glyphToRenderPlan.ts";
import type { HourMarkerContent } from "../glyphs/hourMarkerContent.ts";
import { tryEmitNoonMidnightIndicatorDiskContent } from "./noonMidnightIndicatorRenderPlan.ts";
import { hourLabelStep } from "./topBandHourLabelThinning.ts";
import { topBandWrapOffsetsForCenteredExtent } from "./topBandWrapOffsets.ts";
import type { RenderPlan } from "./renderPlan/renderPlanTypes.ts";

/**
 * Emits hour-disk text glyphs, including phased wrap duplicates at the viewport seam. When 24 labels would run into
 * each other, only every n-th hour is emitted ({@link hourLabelStep}).
 */
export function emitLaidOutSemanticTopBandHourTextMarkersToRenderPlan(
  laidOut: readonly LaidOutSemanticTopBandHourTextMarker[],
  viewportWidthPx: number,
  effectiveTopBandHourMarkerSelection: EffectiveTopBandHourMarkerSelection,
  effectiveTopBandHourMarkers: EffectiveTopBandHourMarkers,
  glyphRenderContext: GlyphRenderContext,
  out: RenderPlan["items"],
): void {
  const realization = effectiveTopBandHourMarkers.realization;
  if (realization.kind !== "text") {
    return;
  }
  const markerColor = realization.resolvedAppearance.color;

  const hourSpec = hourMarkerRepresentationSpecForTopBandEffectiveSelection(effectiveTopBandHourMarkerSelection);
  const typographyOverrides =
    resolveTopBandHourMarkerTextTypographyOverridesFromEffectiveSelection(effectiveTopBandHourMarkerSelection);

  const labels = laidOut.map((inst) => {
    const items: RenderPlan["items"] = [];
    for (const wrapK of topBandWrapOffsetsForCenteredExtent(
      inst.centerX,
      inst.wrapHalfExtentPx,
      viewportWidthPx,
    )) {
      const cx = inst.centerX + wrapK * viewportWidthPx;
      const layout = { cx, cy: inst.centerY, size: inst.sizePx };
      const handled = tryEmitNoonMidnightIndicatorDiskContent(
        {
          realizationKind: "text",
          customization: effectiveTopBandHourMarkers.noonMidnightCustomization,
          structuralHour0To23: inst.structuralHour0To23,
          tapeHourLabel: inst.tapeHourLabel,
          displayLabel: inst.displayLabel,
          layout,
          markerColor,
          hourSpec,
          effectiveTopBandHourMarkerSelection,
          effectiveTopBandHourMarkers,
        },
        glyphRenderContext,
        items,
      );
      if (handled) {
        continue;
      }
      const hourContent: HourMarkerContent = {
        structuralHour0To23: inst.structuralHour0To23,
        displayLabel: inst.displayLabel,
      };
      const glyph = createHourMarkerGlyph(
        hourContent,
        hourSpec,
        typographyOverrides,
        markerColor,
      );
      emitGlyphToRenderPlan(glyph, layout, glyphRenderContext, items);
    }
    return { structuralHour0To23: inst.structuralHour0To23, sizePx: inst.sizePx, items };
  });

  const step = hourLabelStep(labels, viewportWidthPx / 24);
  for (const label of labels) {
    if (label.structuralHour0To23 % step === 0) {
      out.push(...label.items);
    }
  }
}
