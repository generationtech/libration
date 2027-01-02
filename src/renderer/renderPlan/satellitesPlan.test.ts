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
import { createTimeContext } from "../../core/time";
import { normalizeSatellitesPresentation, type SatelliteGroupId } from "../../core/satellitesPresentation";
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../../dev/satellitesScenario";
import { createSatellitesLayer } from "../../layers/satellitesLayer";
import type { SatellitesPayload } from "../../layers/satellitesPayload";
import type { DynamicDataLifecycleAttachment } from "../../lifecycle";
import { buildSatellitesRenderPlan } from "./satellitesPlan";

function planOf(raw: object) {
  const presentation = normalizeSatellitesPresentation(raw);
  const time = createTimeContext(Date.parse(SATELLITES_SCENARIO_UTC), 0, false, {
    dynamicDataLifecycle: {
      getPreparedSatellites: (group: SatelliteGroupId) => buildSatellitesScenario(group),
    } as unknown as DynamicDataLifecycleAttachment,
  });
  const { items } = buildSatellitesRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: createSatellitesLayer({ presentation }).getState(time).data as SatellitesPayload,
  });
  return {
    items,
    names: items.flatMap((item) => (item.kind === "text" ? [item.text] : [])),
  };
}
const EVERY_GROUP = Object.fromEntries(
  ["weather", "navigation", "amateur", "bright"].map((id) => [id, { shown: true }]),
);

describe("satellites on the map", () => {
  it("names Tiangong and Hubble, and nothing when names are off", () => {
    expect(planOf({}).names.sort()).toEqual(["Hubble", "Tiangong"]);
    expect(planOf({ names: false }).names).toEqual([]);
  });

  it("names the small ones only while few are in view", () => {
    expect(planOf({ groups: EVERY_GROUP }).names.sort()).toEqual(["Hubble", "Tiangong"]);
  });

  it("draws less without areas and without the ways ahead", () => {
    const all = planOf({}).items.length;
    const noAreas = planOf({ areas: "none" }).items.length;
    const marksOnly = planOf({ areas: "none", paths: false }).items.length;
    expect(noAreas).toBeLessThan(all);
    expect(marksOnly).toBeLessThan(noAreas);
  });

  it("draws hundreds of marks as few paths", () => {
    expect(planOf({ groups: EVERY_GROUP }).items.length).toBeLessThan(60);
  });

  it("draws nothing without satellites", () => {
    const groups = { tiangong: { shown: false }, hubble: { shown: false } };
    expect(planOf({ groups }).items).toEqual([]);
  });
});
