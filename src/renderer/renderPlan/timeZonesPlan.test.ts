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
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../../core/sceneReferenceFrame";
import type { TimeZoneMapLine } from "../../core/timeZoneMap";
import { normalizeTimeZonesPresentation } from "../../core/timeZonesPresentation";
import type { MapAreaLabel, TimeZonesPayload } from "../../layers/timeZonesPayload";
import type { RenderPath2DItem, RenderTextItem } from "./renderPlanTypes";
import { createMapScreen, mapLineDetail } from "./timeZoneMapPaths";
import { buildTimeZonesRenderPlan, placeAreaLabels } from "./timeZonesPlan";

const [W, H] = [1800, 900];
const border: TimeZoneMapLine = {
  left: 0,
  right: 1,
  lonLat: [0, 1, 2].map(() => new Float32Array([0, 45, 90, 0])),
  bounds: { west: 0, east: 90, north: 45, south: 0 },
};
const label = (lonDeg: number, latDeg: number, text: string, more: Partial<MapAreaLabel> = {}) => ({
  lonDeg,
  latDeg,
  text,
  radiusDeg: 10,
  atSea: false,
  ...more,
});
const payload = (more: Partial<TimeZonesPayload>): TimeZonesPayload => ({
  kind: "timeZones",
  borders: [],
  seaEdges: [],
  labels: [],
  credit: "Credit",
  presentation: normalizeTimeZonesPresentation(undefined),
  ...more,
});
const build = (more: Partial<TimeZonesPayload>, camera = IDENTITY_SCENE_CAMERA) =>
  buildTimeZonesRenderPlan({
    viewportWidthPx: W,
    viewportHeightPx: H,
    camera,
    layerOpacity: 1,
    payload: payload(more),
  }).items;
const screenAt = (scale: number) =>
  createMapScreen(W, H, { ...IDENTITY_SCENE_CAMERA, scale }, EARTH_FIXED_SCENE_REFERENCE_FRAME);

describe("time zones plan", () => {
  it("draws borders where they are, over a dark edge", () => {
    const paths = build({ borders: [border] }).filter((item) => item.kind === "path2d");
    expect(paths).toHaveLength(2);
    const [casing, line] = paths as [RenderPath2DItem, RenderPath2DItem];
    expect(casing.strokeWidthPx!).toBeGreaterThan(line.strokeWidthPx!);
    expect(line).toMatchObject({
      pathDescriptor: {
        commands: [
          { kind: "moveTo", x: 900, y: 225 },
          { kind: "lineTo", x: 1350, y: 450 },
        ],
      },
    });
  });

  it("leaves out what is out of view", () => {
    const south = { ...IDENTITY_SCENE_CAMERA, scale: 4, centerV: 0.85 };
    expect(build({ borders: [border] }, south).filter((item) => item.kind === "path2d")).toEqual([]);
  });

  it("draws a line again on every copy of the world in view", () => {
    const shifted = { ...IDENTITY_SCENE_CAMERA, centerU: 1.125 };
    const line = build({ borders: [border] }, shifted).find((item) => item.kind === "path2d");
    const moves = JSON.stringify(line).split('"moveTo"').length - 1;
    expect(moves).toBe(2);
  });

  it("uses finer lines closer up", () => {
    expect([1, 2, 12].map((scale) => mapLineDetail(screenAt(scale)))).toEqual([2, 1, 0]);
  });

  it("always shows the credit", () => {
    const texts = build({}).filter((item): item is RenderTextItem => item.kind === "text");
    expect(texts.map(({ text }) => text)).toEqual(["Credit"]);
  });
});

describe("placeAreaLabels", () => {
  const place = (labels: MapAreaLabel[]) =>
    placeAreaLabels(labels, screenAt(1), W, H, 13).map(({ text, x, y }) => [text, x, y]);

  it("leaves out labels wider than their area", () => {
    expect(place([label(0, 0, "+5:30", { radiusDeg: 1 }), label(0, 0, "+5:30")])).toHaveLength(1);
  });

  it("gives way to labels before it, and does not repeat a clock nearby", () => {
    expect(place([label(0, 0, "+1"), label(1, 0, "+2"), label(20, 0, "+1"), label(40, 0, "+1")])).toEqual([
      ["+1", 900, 450],
      ["+1", 1100, 450],
    ]);
  });

  it("writes a band at sea once, whatever land nearby says", () => {
    const sea = { atSea: true };
    expect(
      place([label(0, -40, "+1"), label(0, -55, "+1", sea), label(0, 20, "+1", sea)]),
    ).toEqual([
      ["+1", 900, 650],
      ["+1", 900, 725],
    ]);
  });
});
