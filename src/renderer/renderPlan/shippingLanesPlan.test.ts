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
import type { MapPlace } from "../../core/earthMap";
import { createMapLine } from "../../core/mapLine";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { normalizeShippingLanesPresentation } from "../../core/shippingLanesPresentation";
import type { ShippingLanesPayload } from "../../layers/shippingLanesPayload";
import { buildShippingLanesRenderPlan } from "./shippingLanesPlan";

const place = (name: string, lonDeg: number, minZoom: number): MapPlace => ({
  name,
  lonDeg,
  latDeg: 0,
  minZoom,
  isCapital: false,
});
const build = (more: Partial<ShippingLanesPayload>, scale = 1, layerOpacity = 1) =>
  buildShippingLanesRenderPlan({
    viewportWidthPx: 1920,
    viewportHeightPx: 960,
    camera: { ...IDENTITY_SCENE_CAMERA, scale },
    layerOpacity,
    payload: {
      kind: "shippingLanes",
      lanes: [],
      places: [],
      pinNames: { scale: "medium", pins: [] },
      presentation: normalizeShippingLanesPresentation({}),
      ...more,
    },
  }).items;
const namesOf = (items: ReturnType<typeof build>) =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("shipping lanes plan", () => {
  it("draws lanes of more trades wider", () => {
    const lines = [createMapLine(Float32Array.from([0, 0, 16, 0]))];
    const [small, middle, main] = (["small", "middle", "main"] as const).map((rank) => {
      const strokes = build({ lanes: [{ rank, lines }] });
      const last = strokes[strokes.length - 1]!;
      return last.kind === "path2d" ? last.strokeWidthPx! : NaN;
    });
    expect(middle).toBeGreaterThan(small!);
    expect(main).toBeGreaterThan(middle!);
  });

  it("names straits on the whole world, and ports from closer in", () => {
    const places = [place("Strait", 0, 0), place("Port", 20, 3.6)];
    expect(namesOf(build({ places }))).toEqual(["Strait"]);
    expect(namesOf(build({ places }, 2))).toEqual(["Strait", "Port"]);
  });

  it("keeps clear of the names of pins", () => {
    const pinNames: ShippingLanesPayload["pinNames"] = {
      scale: "medium",
      pins: [{ lonDeg: 0, latDeg: 0, name: "A pin with a long name", hasTime: false }],
    };
    expect(namesOf(build({ places: [place("Under it", 3, 0), place("Far away", 90, 0)], pinNames }))).toEqual(["Far away"]);
  });

  it("draws nothing when the layer is clear", () => {
    expect(build({ places: [place("Strait", 0, 0)] }, 1, 0)).toEqual([]);
  });
});
