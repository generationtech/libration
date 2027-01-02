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
import type { Flood, FloodAlert } from "../../core/floods";
import { normalizeFloodsPresentation } from "../../core/floodsPresentation";
import { FLOODS_KIND } from "../../layers/floodsPayload";
import { buildFloodsRenderPlan } from "./floodsPlan";

const at = (country: string, lonDeg: number, latDeg: number, alert: FloodAlert = "green"): Flood => ({
  id: country,
  countries: [country],
  alert,
  lonDeg,
  latDeg,
  startMs: 0,
  endMs: null,
  page: null,
});
const itemsFor = (floods: Flood[], showLabels = true) =>
  buildFloodsRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: FLOODS_KIND,
      floods,
      pinNames: { scale: "medium", pins: [] },
      presentation: normalizeFloodsPresentation({ showLabels }),
    },
  }).items;
const marksIn = (items: ReturnType<typeof itemsFor>) =>
  items.flatMap((item) => (item.kind === "path2d" ? [item] : []));
const textsIn = (items: ReturnType<typeof itemsFor>) =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("floods plan", () => {
  it("draws a mark with a dark edge, and the country", () => {
    const items = itemsFor([at("Chad", 18, 12)]);
    const [casing, mark] = marksIn(items);
    expect(casing!.strokeWidthPx!).toBeGreaterThan(mark!.strokeWidthPx!);
    expect(textsIn(items)).toEqual(["Chad"]);
  });

  it("draws the worst larger, in another color, and on top", () => {
    const marks = marksIn(itemsFor([at("China", 110, 35, "red"), at("Chad", 18, 12)]));
    expect(marks).toHaveLength(4);
    expect(marks[3]!.strokeWidthPx!).toBeGreaterThan(marks[1]!.strokeWidthPx!);
    expect(marks[3]!.stroke).not.toBe(marks[1]!.stroke);
  });

  it("goes without names when they are off, and is empty without floods", () => {
    expect(textsIn(itemsFor([at("Chad", 18, 12)], false))).toEqual([]);
    expect(itemsFor([])).toEqual([]);
  });
});
