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
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { normalizeTectonicPlatesPresentation } from "../../core/tectonicPlatesPresentation";
import type { TectonicPlatesPayload } from "../../layers/tectonicPlatesPayload";
import { buildTectonicPlatesRenderPlan } from "./tectonicPlatesPlan";

const north = createMapLine(Float32Array.from([0, 0, 0, 3.6]));
const build = (more: Partial<TectonicPlatesPayload>) =>
  buildTectonicPlatesRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    camera: IDENTITY_SCENE_CAMERA,
    layerOpacity: 1,
    payload: {
      kind: "tectonicPlates",
      spreading: [],
      transform: [],
      subduction: [],
      collision: [],
      names: [],
      credit: "Credit",
      creditRow: 0,
      presentation: normalizeTectonicPlatesPresentation({}),
      ...more,
    },
  }).items;
const texts = (items: ReturnType<typeof build>) =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("tectonic plates plan", () => {
  it("points the teeth of a subduction to the left of its line", () => {
    const teeth = build({ subduction: [north] }).flatMap((item) =>
      item.kind === "path2d" && item.pathKind === "descriptor" && item.fill !== undefined
        ? [item.pathDescriptor.commands]
        : [],
    );
    expect(teeth).toHaveLength(1);
    const xs = teeth[0]!.flatMap((c) => ("x" in c ? [c.x] : []));
    expect(xs).toHaveLength(3);
    expect(Math.max(...xs)).toBeCloseTo(900);
    expect(Math.min(...xs)).toBeLessThan(895);
  });

  it("gives no teeth to other boundaries", () => {
    const items = build({ spreading: [north], transform: [north], collision: [north] });
    expect(items.some((item) => item.kind === "path2d" && item.fill !== undefined)).toBe(false);
  });

  it("names plates with room for it, and always gives the credit", () => {
    const names = [
      { lonDeg: 0, latDeg: 0, radiusDeg: 20, text: "Africa" },
      { lonDeg: 60, latDeg: 0, radiusDeg: 1, text: "Sliver" },
    ];
    expect(texts(build({ names }))).toEqual(["Africa", "Credit"]);
    expect(texts(build({}))).toEqual(["Credit"]);
  });
});
