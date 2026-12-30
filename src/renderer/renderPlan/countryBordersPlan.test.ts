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
import { normalizeCountryBordersPresentation } from "../../core/countryBordersPresentation";
import { createMapLine } from "../../core/mapLine";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { buildCountryBordersRenderPlan } from "./countryBordersPlan";

const line = createMapLine(Float32Array.from([0, 0, 9, 0]));
const build = (lines: { agreed?: boolean; disputed?: boolean }, camera = IDENTITY_SCENE_CAMERA) =>
  buildCountryBordersRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    camera,
    layerOpacity: 1,
    payload: {
      kind: "countryBorders",
      agreed: lines.agreed ? [line] : [],
      disputed: lines.disputed ? [line] : [],
      presentation: normalizeCountryBordersPresentation({}),
    },
  }).items.map((item) =>
    item.kind === "path2d" && item.pathKind === "descriptor"
      ? item.pathDescriptor.commands.map((c) => ("x" in c ? [c.kind, Math.round(c.x), c.y] : []))
      : [],
  );

describe("country borders plan", () => {
  it("draws an agreed border whole, with a dark edge under it", () => {
    const whole = [
      ["moveTo", 900, 450],
      ["lineTo", 945, 450],
    ];
    expect(build({ agreed: true })).toEqual([whole, whole]);
  });

  it("draws a disputed one in dashes of the same length on screen at any zoom", () => {
    const dashes = [900, 910, 920, 930, 940].flatMap((x) => [
      ["moveTo", x, 450],
      ["lineTo", x + 5, 450],
    ]);
    expect(build({ disputed: true })[1]!.slice(0, 10)).toEqual(dashes);
    const zoomed = build({ disputed: true }, { ...IDENTITY_SCENE_CAMERA, scale: 2 })[1]!;
    expect(zoomed.slice(0, 2)).toEqual(dashes.slice(0, 2));
    expect(zoomed.length).toBe(18);
  });

  it("draws nothing without borders", () => {
    expect(build({})).toEqual([]);
  });
});
