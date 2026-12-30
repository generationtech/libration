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
import { climateBandsFor } from "../../core/climateBands";
import { normalizeClimateBandsPresentation } from "../../core/climateBandsPresentation";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import { buildClimateBandsRenderPlan } from "./climateBandsPlan";

const [W, H] = [1800, 900];
const build = (raw: unknown = {}, camera: SceneCamera = IDENTITY_SCENE_CAMERA) => {
  const { items } = buildClimateBandsRenderPlan({
    viewportWidthPx: W,
    viewportHeightPx: H,
    camera,
    layerOpacity: 1,
    payload: {
      kind: "climateBands",
      ...climateBandsFor(23.5),
      presentation: normalizeClimateBandsPresentation(raw),
    },
  });
  const paths = items.filter((item) => item.kind === "path2d");
  return {
    texts: items.flatMap((item) => (item.kind === "text" ? [item] : [])),
    tints: paths.filter((item) => item.fill !== undefined),
    strokes: paths.filter((item) => item.fill === undefined),
  };
};

describe("climate bands plan", () => {
  it("tints the tropics and both polar bands, and draws five lines with dark edges", () => {
    const { tints, strokes, texts } = build();
    expect(tints).toHaveLength(3);
    expect(strokes).toHaveLength(10);
    expect(texts).toHaveLength(10);
  });

  it("keeps the names of bands and lines clear of each other", () => {
    const rows = build().texts.map(({ y, textBaseline, font }) => ({
      top: textBaseline === "bottom" ? y - font.sizePx : y - font.sizePx / 2,
      bottom: textBaseline === "bottom" ? y : y + font.sizePx / 2,
    }));
    rows.sort((a, b) => a.top - b.top);
    rows.slice(1).forEach((row, i) => expect(row.top).toBeGreaterThan(rows[i]!.bottom));
  });

  it("leaves out names and tint when they are off", () => {
    const { tints, texts, strokes } = build({ showNames: false, showTint: false });
    expect([tints.length, texts.length, strokes.length]).toEqual([0, 0, 10]);
  });

  it("draws only what is in view", () => {
    const zoomed = build({}, { scale: 4, centerU: 0.5, centerV: 0.5 });
    expect(zoomed.texts.map(({ text }) => text)).toEqual(["Tropical", "Equator"]);
    expect(zoomed.tints).toHaveLength(1);
  });
});
