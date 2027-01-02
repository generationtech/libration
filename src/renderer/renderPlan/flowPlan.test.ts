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
import type { FlowKind } from "../../core/flow";
import { normalizeFlowPresentation } from "../../core/flowPresentation";
import { buildFlowScenario } from "../../dev/weatherScenario";
import type { FlowPayload } from "../../layers/flowPayload";
import { overlayReadabilityHintsAt } from "../../layers/overlayReadabilityHintsAt";
import { createTimeContext } from "../../core/time";
import { buildFlowRenderPlan } from "./flowPlan";

const payloadOf = (
  kind: FlowKind,
  { motionMs = null, ...presentation }: { motionMs?: number | null; density?: string } = {},
): FlowPayload => {
  const { flow, gust } = buildFlowScenario(kind);
  return {
    kind,
    flow,
    gust,
    motionMs,
    presentation: normalizeFlowPresentation(presentation),
    readability: overlayReadabilityHintsAt(createTimeContext(0, 0, false)),
  };
};
const W = 1920;
const H = 960;
const planOf = (payload: FlowPayload, layerOpacity = 1) =>
  buildFlowRenderPlan({ viewportWidthPx: W, viewportHeightPx: H, layerOpacity, payload }).items.map(
    (item) => {
      if (item.kind !== "path2d" || item.pathKind !== "polygons") throw new Error("not arrows");
      return { fill: String(item.fill), ...item.polygons };
    },
  );
type Shapes = ReturnType<typeof planOf>[number];
const countOf = ({ points, cornersEach }: Shapes) => points.length / 2 / cornersEach;
const totalOf = (shapes: readonly Shapes[]) => shapes.reduce((sum, one) => sum + countOf(one), 0);
const isEdge = ({ fill }: Shapes) => fill.startsWith("rgba(8, 12, 20");
const arrowsOf = (payload: FlowPayload) => planOf(payload).filter((one) => !isEdge(one));

describe("the arrows of the wind", () => {
  it("each have a dark edge, all of them beneath the colors", () => {
    const shapes = planOf(payloadOf("wind"));
    const edges = shapes.filter(isEdge);
    expect(shapes.slice(0, edges.length).every(isEdge)).toBe(true);
    expect(totalOf(edges)).toBe(totalOf(shapes) / 2);
    expect(totalOf(edges)).toBeGreaterThan(3_000);
  });

  it("are drawn a few to a path, which a canvas fills far faster than all in one", () => {
    expect(Math.max(...planOf(payloadOf("wind")).map(countOf))).toBeLessThanOrEqual(24);
  });

  it("are as many as is wanted, and of the jet stream only where it is", () => {
    const counts = ["few", "normal", "many"].map((density) =>
      totalOf(arrowsOf(payloadOf("wind", { density }))),
    );
    expect(counts[1]).toBeGreaterThan(counts[0]! * 2);
    expect(counts[2]).toBeGreaterThan(counts[1]! * 1.6);
    expect(totalOf(arrowsOf(payloadOf("jetStream")))).toBeLessThan(counts[1]! / 3);
  });

  it("of the waves and the currents stay on the sea", () => {
    for (const kind of ["waves", "seaCurrents"] as const) {
      const payload = payloadOf(kind);
      // In the middle of the Sahara, Siberia, and Brazil.
      const inland = [[10, 23], [100, 62], [-52, -10]].map(([lon, lat]) => [
        ((lon! + 180) / 360) * W,
        ((90 - lat!) / 180) * H,
      ]);
      const shapes = arrowsOf(payload);
      expect(totalOf(shapes)).toBeGreaterThan(1_000);
      for (const { points } of shapes) {
        for (let i = 0; i < points.length; i += 2) {
          for (const [x, y] of inland) {
            expect(Math.hypot(points[i]! - x!, points[i + 1]! - y!)).toBeGreaterThan(20);
          }
        }
      }
    }
  });

  it("have real numbers for corners at any moment, also where they start and end", () => {
    for (const motionMs of [0, 1, 3_399, 1.8e12]) {
      for (const { points } of planOf(payloadOf("jetStream", { motionMs }))) {
        expect(points.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it("move with time and are back after one run, and stand still without a clock", () => {
    const at = (motionMs: number | null) => arrowsOf(payloadOf("wind", { motionMs }))[0]!.points;
    expect(at(400)).not.toEqual(at(0));
    at(3_400).forEach((px, i) => expect(px).toBeCloseTo(at(0)[i]!, 1));
    expect(at(null)).toEqual(at(null));
  });

  it("are not there when they cannot be seen", () => {
    expect(planOf(payloadOf("wind"), 0)).toEqual([]);
  });
});
