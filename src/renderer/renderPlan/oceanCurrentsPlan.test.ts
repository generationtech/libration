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
import { createMapLine } from "../../core/mapLine";
import { normalizeOceanCurrentsPresentation } from "../../core/oceanCurrentsPresentation";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import type { OceanCurrentsPayload } from "../../layers/oceanCurrentsPayload";
import { buildOceanCurrentsRenderPlan } from "./oceanCurrentsPlan";

/** 16 degrees of the equator, 80 px: room for one arrowhead. */
const eastward = createMapLine(Float32Array.from([0, 0, 16, 0]));
const build = (more: Partial<OceanCurrentsPayload>) =>
  buildOceanCurrentsRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    camera: IDENTITY_SCENE_CAMERA,
    layerOpacity: 1,
    payload: {
      kind: "oceanCurrents",
      currents: [],
      names: [],
      credit: "Credit",
      creditRow: 0,
      presentation: normalizeOceanCurrentsPresentation({}),
      ...more,
    },
  }).items;
const arrowsOf = (items: ReturnType<typeof build>) =>
  items.flatMap((item) =>
    item.kind === "path2d" && item.pathKind === "descriptor" && item.fill !== undefined
      ? [{ fill: item.fill, points: item.pathDescriptor.commands.flatMap((c) => ("x" in c ? [c] : [])) }]
      : [],
  );

describe("ocean currents plan", () => {
  it("points arrowheads the way the line goes", () => {
    const [arrow, ...rest] = arrowsOf(
      build({ currents: [{ warmth: "warm", isStrong: true, lines: [eastward] }] }),
    );
    expect(rest).toEqual([]);
    const [tip, ...back] = arrow!.points;
    expect(back).toHaveLength(2);
    expect(back.every(({ x }) => x < tip!.x)).toBe(true);
    expect(tip!.y).toBeCloseTo(450);
  });

  it("tells warm, cold, and other water apart, and makes strong currents larger", () => {
    const [warm, cold, even, strong] = arrowsOf(
      build({
        currents: [
          { warmth: "warm", isStrong: false, lines: [eastward] },
          { warmth: "cold", isStrong: false, lines: [eastward] },
          { warmth: "even", isStrong: false, lines: [eastward] },
          { warmth: "even", isStrong: true, lines: [eastward] },
        ],
      }),
    );
    expect(new Set([warm!.fill, cold!.fill, even!.fill]).size).toBe(3);
    const lengthOf = (arrow: typeof warm) => arrow!.points[0]!.x - arrow!.points[1]!.x;
    expect(lengthOf(strong)).toBeGreaterThan(lengthOf(even));
  });

  it("gives names, and always the credit", () => {
    const names = [{ lonDeg: 0, latDeg: 0, radiusDeg: 30, text: "Gulf Stream" }];
    const texts = (items: ReturnType<typeof build>) =>
      items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(texts(build({ names }))).toEqual(["Gulf Stream", "Credit"]);
    expect(texts(build({}))).toEqual(["Credit"]);
  });
});
