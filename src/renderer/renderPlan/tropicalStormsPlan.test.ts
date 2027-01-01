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
  normalizeTropicalStormsPresentation,
  type TropicalStormsPresentation,
} from "../../core/tropicalStormsPresentation";
import type { Storm, StormFix } from "../../core/tropicalStorms";
import { drawnStorm } from "../../layers/tropicalStormsLayer";
import { TROPICAL_STORMS_KIND, type TropicalStormsPayload } from "../../layers/tropicalStormsPayload";
import { buildTropicalStormsRenderPlan, STORM_COLORS } from "./tropicalStormsPlan";

const HOUR = 3_600_000;
const fix = (hours: number, lonDeg: number, latDeg: number, windKt: number): StormFix => ({
  timeMs: hours * HOUR,
  lonDeg,
  latDeg,
  windKt,
  pressureHpa: null,
  reach: [[120, 90, 60, 90], [60, 50, 30, 50], [0, 0, 0, 0]],
});
const storm = (lonDeg: number): Storm => ({
  id: "a",
  name: "Milton",
  track: [fix(0, lonDeg - 4, 18, 30), fix(24, lonDeg, 20, 120), fix(48, lonDeg + 5, 24, 120)],
  forecast: [fix(48, lonDeg + 4, 25, 120), fix(72, lonDeg + 8, 30, 120)],
  issuedMs: 24 * HOUR,
  isOver: true,
});
function itemsFor(
  patch: Partial<TropicalStormsPayload> = {},
  raw: Partial<TropicalStormsPresentation> = {},
  lonDeg = -90,
) {
  const presentation = normalizeTropicalStormsPresentation(raw);
  return buildTropicalStormsRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: TROPICAL_STORMS_KIND,
      storms: [drawnStorm(storm(lonDeg), 24 * HOUR, presentation)!],
      forming: [],
      runs: [],
      plume: null,
      turn: 0,
      pinNames: { scale: "medium", pins: [] },
      credit: "Storms: GDACS",
      creditRow: 0,
      presentation,
      ...patch,
    },
  }).items;
}
const textsOf = (items: ReturnType<typeof itemsFor>) =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
const all = (items: ReturnType<typeof itemsFor>) => JSON.stringify(items);

describe("tropical storms plan", () => {
  it("names a storm, its category, and the days of its forecast", () => {
    const texts = textsOf(itemsFor());
    expect(texts).toEqual(expect.arrayContaining(["4", "Milton", "24 h", "48 h", "Storms: GDACS"]));
  });

  it("leaves names out when they are off, and keeps the credit", () => {
    const texts = textsOf(itemsFor({}, { showLabels: false }));
    expect(texts).not.toContain("Milton");
    expect(texts).not.toContain("24 h");
    expect(texts).toContain("Storms: GDACS");
  });

  it("colors the path by how strong the storm was", () => {
    const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    const colors = all(itemsFor()).replace(/\s/g, "");
    for (const strength of ["depression", "category1", "category4"] as const) {
      expect(colors).toContain(channels(STORM_COLORS[strength]).join(","));
    }
  });

  it("draws less without the reach of the wind", () => {
    expect(itemsFor({}, { showReach: false }).length).toBe(itemsFor().length - 2);
  });

  it("lays the plume under everything, over the whole world", () => {
    const plume = { widthPx: 2, heightPx: 1, rgba: new Uint8ClampedArray(8) };
    expect(itemsFor({ plume })[0]).toMatchObject({
      kind: "rasterPatch",
      destWidth: 1800,
      destHeight: 900,
      rgba: plume.rgba,
    });
  });

  it("marks where a storm may form, and how likely", () => {
    const forming = [{ id: "70L", lonDeg: 0, latDeg: 10, chance: 0.52, aroundMs: 0 }];
    expect(textsOf(itemsFor({ forming }))).toContain("May form · 50%");
  });

  it("shows a storm at 180° on both edges of the map", () => {
    expect(textsOf(itemsFor({}, {}, 179.9)).filter((text) => text === "4").length).toBe(2);
  });
});
