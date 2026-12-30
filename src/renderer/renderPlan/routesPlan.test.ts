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
import { normalizeRoutesPresentation, type RoutesPresentation } from "../../core/routesPresentation";
import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { createMapRoute } from "../../layers/routesLayer";
import { buildRoutesRenderPlan } from "./routesPlan";

const NEW_YORK = { lonDeg: -74, latDeg: 40.7 };
const TOKYO = { lonDeg: 139.7, latDeg: 35.7 };
const LONDON = { lonDeg: 0, latDeg: 51.5 };
const itemsFor = (
  routes = [createMapRoute("Far", [NEW_YORK, TOKYO])],
  presentation: Partial<RoutesPresentation> = {},
  pins: DrawnPinNames["pins"] = [],
) =>
  buildRoutesRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: "routes",
      routes,
      pinNames: { scale: "medium", pins },
      presentation: normalizeRoutesPresentation(presentation),
    },
  }).items;
const labelsFor = (...args: Parameters<typeof itemsFor>) =>
  itemsFor(...args).flatMap((item) => (item.kind === "text" ? [item] : []));

describe("routes plan", () => {
  it("draws a route over the date line on both sides of the map, never across it", () => {
    const line = itemsFor().find((item) => item.kind === "path2d")!;
    const commands = line.kind === "path2d" && "pathDescriptor" in line ? line.pathDescriptor.commands : [];
    expect(commands.filter(({ kind }) => kind === "moveTo")).toHaveLength(2);
    const xs = commands.flatMap((c) => ("x" in c ? [c.x] : []));
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(1800);
  });

  it("gives the name and the length, above the middle of the way", () => {
    const [label] = labelsFor([createMapRoute("Atlantic", [LONDON, NEW_YORK])]);
    expect(label!.text).toBe("Atlantic · 5,580 km");
    expect(label!.y).toBeLessThan((900 * (90 - 53)) / 180);
    expect(labelsFor(undefined, { showLabels: false })).toEqual([]);
  });

  it("keeps labels off each other and off the names of pins", () => {
    const route = createMapRoute("Atlantic", [LONDON, NEW_YORK]);
    const [a, b] = labelsFor([route, route]);
    expect(Math.abs(a!.y - b!.y) > a!.font.sizePx || Math.abs(a!.x - b!.x) > 100).toBe(true);
    const pin = { lonDeg: (a!.x / 1800) * 360 - 180, latDeg: 90 - (a!.y / 900) * 180, name: "Here", hasTime: false };
    expect(labelsFor([route], {}, [pin])[0]).not.toMatchObject({ x: a!.x, y: a!.y });
  });
});
