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
import type { VolcanicEruption } from "../../core/volcanicEruptions";
import { normalizeVolcanoesPresentation } from "../../core/volcanoesPresentation";
import type { Volcano } from "../../core/volcanoList";
import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { VOLCANOES_KIND } from "../../layers/volcanoesPayload";
import { buildVolcanoesRenderPlan } from "./volcanoesPlan";

const at = (volcanoId: string, lonDeg: number, latDeg: number): VolcanicEruption => ({
  volcanoId,
  name: volcanoId,
  lonDeg,
  latDeg,
  startMs: 0,
  endMs: null,
});
const itemsFor = (
  eruptions: VolcanicEruption[],
  presentation: Parameters<typeof normalizeVolcanoesPresentation>[0] = {},
  pins: DrawnPinNames["pins"] = [],
  resting: Volcano[] = [],
) =>
  buildVolcanoesRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: VOLCANOES_KIND,
      eruptions,
      resting,
      pinNames: { scale: "medium", pins },
      presentation: normalizeVolcanoesPresentation(presentation),
    },
  }).items;
const countOf = (items: ReturnType<typeof itemsFor>, kind: string) =>
  items.filter((item) => item.kind === kind).length;

describe("erupting volcanoes plan", () => {
  it("draws a glow, a cone and a name where a volcano is", () => {
    const items = itemsFor([at("Etna", 15, 37.7)]);
    const glow = items.find((item) => item.kind === "radialGradientFill");
    expect(glow).toMatchObject({ clipCx: 195 * 5, clipCy: (90 - 37.7) * 5 });
    expect(countOf(items, "path2d")).toBe(1);
    expect(items.flatMap((item) => (item.kind === "text" ? [item.text] : []))).toEqual(["Etna"]);
  });

  it("draws every cone in a crowd, and only the names there is room for", () => {
    const crowd = Array.from({ length: 12 }, (_, i) => at(`Volcano ${i}`, 110 + i * 0.6, -8));
    const items = itemsFor(crowd);
    expect(countOf(items, "path2d")).toBe(12);
    expect(countOf(items, "text")).toBeGreaterThan(0);
    expect(countOf(items, "text")).toBeLessThan(12);
  });

  it("keeps a cone that lies under the name of a pin", () => {
    const pin = { name: "A long pin name", lonDeg: 14, latDeg: 37.7, hasTime: false };
    expect(countOf(itemsFor([at("Etna", 15, 37.7)], {}, [pin]), "path2d")).toBe(1);
  });

  it("draws the resting ones first, small, in few paths, and without names", () => {
    const resting = Array.from({ length: 120 }, (_, i): Volcano => ({
      id: String(i),
      name: `Volcano ${i}`,
      lonDeg: i - 60,
      latDeg: 10,
      heightM: null,
      form: null,
      lastEruption: null,
    }));
    const items = itemsFor([at("Etna", 15, 37.7)], {}, [], resting);
    expect(items.slice(0, 4).map(({ kind }) => kind)).toEqual([
      "path2d",
      "path2d",
      "path2d",
      "radialGradientFill",
    ]);
    expect(countOf(items, "text")).toBe(1);
  });

  it("goes without names when they are off", () => {
    expect(countOf(itemsFor([at("Etna", 15, 37.7)], { showLabels: false }), "text")).toBe(0);
  });
});
