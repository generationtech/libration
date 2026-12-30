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
import { lunarHorizonCurves, moonlitNightArea } from "../../core/lunarHorizon";
import { normalizeLunarHorizonPresentation } from "../../core/lunarHorizonPresentation";
import { LUNAR_HORIZON_KIND, type LunarHorizonPayload } from "../../layers/lunarHorizonPayload";
import { buildLunarHorizonRenderPlan } from "./lunarHorizonPlan";
import type { RenderPath2DItem, RenderPlan, RenderTextItem } from "./renderPlanTypes";

const W = 1440;
const H = 720;

function payload(
  moon: { latDeg: number; lonDeg: number },
  sun: { latDeg: number; lonDeg: number },
): LunarHorizonPayload {
  return {
    kind: LUNAR_HORIZON_KIND,
    curves: lunarHorizonCurves(moon),
    moonlitArea: moonlitNightArea(moon, sun),
    presentation: normalizeLunarHorizonPresentation(undefined),
  };
}

function build(data: LunarHorizonPayload, layerOpacity = 1): RenderPlan {
  return buildLunarHorizonRenderPlan({
    viewportWidthPx: W,
    viewportHeightPx: H,
    layerOpacity,
    payload: data,
  });
}

const texts = (plan: RenderPlan) =>
  plan.items.filter((i): i is RenderTextItem => i.kind === "text");
const commands = (plan: RenderPlan, which: "fill" | "stroke") => {
  const item = plan.items.find(
    (i): i is RenderPath2DItem => i.kind === "path2d" && i[which] !== undefined,
  );
  return item?.pathKind === "descriptor" ? item.pathDescriptor.commands : [];
};

describe("buildLunarHorizonRenderPlan", () => {
  it("names moonrise west of the Moon and moonset east of it, both toward the Moon", () => {
    const labels = texts(build(payload({ latDeg: 10, lonDeg: 0 }, { latDeg: -10, lonDeg: 120 })));
    expect(labels.map((t) => t.text)).toEqual(["Moonrise", "Moonset"]);
    // The line crosses the equator 90° either side of the Moon: a quarter and three quarters
    // across. The names sit a little above it, 7 px toward the Moon.
    expect(labels[0]!.x).toBeGreaterThan(W / 4 + 3);
    expect(labels[0]!.x).toBeLessThan(W / 4 + 11);
    expect(labels[0]!.textAlign).toBe("left");
    expect(labels[1]!.x).toBeLessThan((3 * W) / 4 - 3);
    expect(labels[1]!.x).toBeGreaterThan((3 * W) / 4 - 11);
    expect(labels[1]!.textAlign).toBe("right");
  });

  it("never draws a line across the map where the horizon crosses the date line", () => {
    const line = commands(build(payload({ latDeg: 0.2, lonDeg: 120 }, { latDeg: 0, lonDeg: 0 })), "stroke");
    let previous: { x: number; y: number } | null = null;
    for (const c of line) {
      if (c.kind !== "moveTo" && c.kind !== "lineTo") {
        continue;
      }
      if (c.kind === "lineTo" && previous) {
        expect(Math.abs(c.x - previous.x)).toBeLessThan(W / 20);
      }
      previous = c;
    }
  });

  it("names each half once, without a cut-off name where a copy only grazes the edge", () => {
    for (let lonDeg = -180; lonDeg < 180; lonDeg += 7) {
      const moon = { latDeg: -20, lonDeg };
      const labels = texts(build(payload(moon, { latDeg: 0, lonDeg: 0 })));
      expect(labels.length).toBeLessThanOrEqual(2);
      for (const label of labels) {
        expect(label.x).toBeGreaterThan(0);
        expect(label.x).toBeLessThan(W);
      }
    }
  });

  it("fills one outline to the top of the map when the moonlit area holds the pole", () => {
    const fill = commands(build(payload({ latDeg: 25, lonDeg: 170 }, { latDeg: -23, lonDeg: 0 })), "fill");
    expect(fill.filter((c) => c.kind === "moveTo")).toHaveLength(1);
    const points = fill.flatMap((c) => (c.kind === "lineTo" || c.kind === "moveTo" ? [c] : []));
    expect(Math.min(...points.map((p) => p.x))).toBeLessThanOrEqual(0);
    expect(Math.max(...points.map((p) => p.x))).toBeGreaterThanOrEqual(W);
    expect(points[points.length - 1]!.y).toBeCloseTo(0, 5);
  });

  it("draws only the line when there is no moonlit area, and nothing when transparent", () => {
    const data = { ...payload({ latDeg: 10, lonDeg: 0 }, { latDeg: 0, lonDeg: 90 }), moonlitArea: null };
    expect(commands(build(data), "fill")).toEqual([]);
    expect(commands(build(data), "stroke").length).toBeGreaterThan(0);
    expect(build(data, 0).items).toEqual([]);
  });
});
