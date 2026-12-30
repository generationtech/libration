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
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { normalizeSolarMeridiansPresentation } from "../../core/solarMeridiansPresentation";
import { buildSolarMeridiansRenderPlan } from "./solarMeridiansPlan";

const [W, H] = [1800, 900];
const build = (noonLonDeg: number, raw: unknown = {}, camera = IDENTITY_SCENE_CAMERA) => {
  const { items } = buildSolarMeridiansRenderPlan({
    viewportWidthPx: W,
    viewportHeightPx: H,
    camera,
    layerOpacity: 1,
    payload: {
      kind: "solarMeridians",
      noonLonDeg,
      midnightLonDeg: noonLonDeg > 0 ? noonLonDeg - 180 : noonLonDeg + 180,
      presentation: normalizeSolarMeridiansPresentation(raw),
    },
  });
  return {
    names: items.flatMap((item) => (item.kind === "text" ? [[item.text, item.textAlign]] : [])),
    // Every other one is a dark edge.
    lines: items
      .filter((item) => item.kind === "path2d")
      .filter((_, i) => i % 2 === 1)
      .map((item) => (item.pathKind === "descriptor" ? item.pathDescriptor.commands : [])),
  };
};

describe("solar noon and midnight plan", () => {
  it("draws both from pole to pole", () => {
    expect(build(35).lines).toEqual([
      [
        { kind: "moveTo", x: 1075, y: 0 },
        { kind: "lineTo", x: 1075, y: H },
      ],
      [
        { kind: "moveTo", x: 175, y: 0 },
        { kind: "lineTo", x: 175, y: H },
      ],
    ]);
  });

  it("names them on the side with room", () => {
    expect(build(35).names).toEqual([
      ["Solar noon", "left"],
      ["Solar midnight", "left"],
    ]);
    expect(build(-2).names[1]).toEqual(["Solar midnight", "right"]);
    expect(build(35, { showNames: false }).names).toEqual([]);
  });

  it("draws nothing that is out of view", () => {
    const { lines, names } = build(35, {}, { ...IDENTITY_SCENE_CAMERA, scale: 8, centerU: 0.8 });
    expect([lines, names]).toEqual([[], []]);
  });
});
