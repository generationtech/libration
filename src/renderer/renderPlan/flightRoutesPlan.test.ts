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
import { normalizeFlightRoutesPresentation } from "../../core/flightRoutesPresentation";
import { createMapLine } from "../../core/mapLine";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import type { FlightRoutesPayload } from "../../layers/flightRoutesPayload";
import { buildFlightRoutesRenderPlan } from "./flightRoutesPlan";

const city = (name: string, lonDeg: number, minZoom: number): MapPlace => ({
  name,
  lonDeg,
  latDeg: 0,
  minZoom,
  isCapital: false,
});
const build = (more: Partial<FlightRoutesPayload>, scale = 1, layerOpacity = 1) =>
  buildFlightRoutesRenderPlan({
    viewportWidthPx: 1920,
    viewportHeightPx: 960,
    camera: { ...IDENTITY_SCENE_CAMERA, scale },
    layerOpacity,
    payload: {
      kind: "flightRoutes",
      routes: [],
      cities: [],
      pinNames: { scale: "medium", pins: [] },
      credit: "Credit",
      creditRow: 0,
      presentation: normalizeFlightRoutesPresentation({}),
      ...more,
    },
  }).items;
const textsOf = (items: ReturnType<typeof build>) =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("flight routes plan", () => {
  it("draws every route once", () => {
    const routes = Array.from({ length: 20 }, (_, i) =>
      createMapLine(Float32Array.from([i, 0, i + 10, 20])),
    );
    const starts = build({ routes }).flatMap((item) =>
      item.kind === "path2d" && "pathDescriptor" in item
        ? item.pathDescriptor!.commands.filter(({ kind }) => kind === "moveTo")
        : [],
    );
    expect(starts).toHaveLength(20);
  });

  it("names more cities from closer in, and always gives the credit", () => {
    const cities = [city("Hub", 0, 0), city("Smaller", 20, 3.6)];
    expect(textsOf(build({ cities }))).toEqual(["Hub", "Credit"]);
    expect(textsOf(build({ cities }, 2))).toEqual(["Hub", "Smaller", "Credit"]);
    expect(textsOf(build({}))).toEqual(["Credit"]);
  });

  it("draws nothing when the layer is clear", () => {
    expect(build({ cities: [city("Hub", 0, 0)] }, 1, 0)).toEqual([]);
  });
});
