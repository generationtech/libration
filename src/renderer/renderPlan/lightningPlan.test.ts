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
import type { LightningPicture } from "../../core/lightning";
import { normalizeLightningPresentation } from "../../core/lightningPresentation";
import { buildLightningScenario } from "../../dev/lightningScenario";
import { LIGHTNING_KIND } from "../../layers/lightningPayload";
import { buildLightningRenderPlan } from "./lightningPlan";

const RECORDED = buildLightningScenario().pictures;
const presentation = normalizeLightningPresentation({ color: "#102030" });

const bolt = (minutesOld: number, strength: number): LightningPicture => ({
  takenAtMs: 0,
  minutesOld,
  lonDeg: Float32Array.of(minutesOld),
  latDeg: Float32Array.of(0),
  strength: Float32Array.of(strength),
});
const planOf = (pictures: readonly LightningPicture[], shown = presentation) =>
  buildLightningRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: { kind: LIGHTNING_KIND, pictures, presentation: shown },
  });
const fillsOf = (pictures: readonly LightningPicture[]) =>
  planOf(pictures).items.flatMap((item) =>
    item.kind === "path2d" && item.fill !== undefined ? [item.fill] : [],
  );
const alphaOf = (fill: string) => Number(/([\d.]+)\)$/.exec(fill)![1]);

describe("lightning on the map", () => {
  it("is a bolt in its color, fainter the older it is, the newest on top", () => {
    const fills = fillsOf([bolt(0, 0.1), bolt(25, 0.1)]);
    expect(fills).toHaveLength(2);
    expect(fills[1]).toContain("16");
    expect(alphaOf(fills[0]!)).toBeLessThan(alphaOf(fills[1]!) / 2);
    expect(alphaOf(fills[1]!)).toBe(1);
  });

  it("glows where there was much of it just now", () => {
    expect(fillsOf([bolt(0, 0.9)]).length).toBeGreaterThan(1);
    expect(fillsOf([bolt(5, 0.9)])).toHaveLength(1);
  });

  it("is few paths for a whole world of it", () => {
    expect(planOf(RECORDED).items.length).toBeLessThan(80);
  });

  it("uses the same plan again until something changes", () => {
    const plan = planOf(RECORDED);
    expect(planOf(RECORDED)).toBe(plan);
    expect(planOf(RECORDED, normalizeLightningPresentation({ color: "#ffffff" }))).not.toBe(plan);
  });

  it("is nothing without lightning", () => {
    expect(planOf([]).items).toEqual([]);
  });
});
