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
import { normalizeWildfiresPresentation } from "../../core/wildfiresPresentation";
import { buildWildfiresScenario, WILDFIRES_SCENARIO_UTC } from "../../dev/wildfiresScenario";
import { WILDFIRES_KIND } from "../../layers/wildfiresPayload";
import { buildWildfiresRenderPlan } from "./wildfiresPlan";

const DAY = buildWildfiresScenario().days;
const presentation = normalizeWildfiresPresentation({ color: "#102030" });

/** Of one fire, in the last hour. */
const fireOf = (powerMw: number, lonDeg = 0) => [
  {
    lonDeg: Float32Array.of(lonDeg),
    latDeg: Float32Array.of(0),
    powerMw: Float32Array.of(powerMw),
    minute: Int32Array.of(Date.parse(WILDFIRES_SCENARIO_UTC) / 60_000 - 60),
  },
];
const planOf = (sightings: typeof DAY, shown = presentation) =>
  buildWildfiresRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: WILDFIRES_KIND,
      sightings,
      untilMs: Date.parse(WILDFIRES_SCENARIO_UTC),
      presentation: shown,
    },
  });
const fillsOf = (sightings: typeof DAY) =>
  planOf(sightings).items.map((item) => (item.kind === "path2d" ? item.fill : undefined));

describe("fires on the map", () => {
  it("gives stronger fires an ember, and the strongest a glow", () => {
    expect(fillsOf(fireOf(30))).toHaveLength(2);
    expect(fillsOf(fireOf(300))).toHaveLength(3);
    expect(fillsOf(fireOf(3000))).toHaveLength(4);
    expect(fillsOf(fireOf(30))[1]).toContain("16");
  });

  it("draws a whole day as few paths, and keeps a picture of it", () => {
    const plan = planOf(DAY);
    expect(plan.isKept).toBe(true);
    expect(plan.items.length).toBeLessThan(80);
    expect(planOf(fireOf(30)).isKept).toBe(false);
  });

  it("uses the same plan again until something changes", () => {
    const plan = planOf(DAY);
    expect(planOf(DAY)).toBe(plan);
    expect(planOf(DAY, normalizeWildfiresPresentation({ strongOnly: true }))).not.toBe(plan);
  });

  it("draws nothing without fires", () => {
    expect(planOf([]).items).toEqual([]);
  });
});
