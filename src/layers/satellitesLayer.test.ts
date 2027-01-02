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
import { createTimeContext } from "../core/time";
import {
  HUBBLE_CATALOGUE_NUMBER,
  ISS_CATALOGUE_NUMBER,
  TIANGONG_CATALOGUE_NUMBER,
} from "../core/satellites";
import {
  normalizeSatellitesPresentation,
  SATELLITE_GROUP_IDS,
  type SatelliteAreas,
  type SatelliteGroupId,
} from "../core/satellitesPresentation";
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { createSatellitesLayer } from "./satellitesLayer";
import { isSatellitesPayload, type SatellitesPayload } from "./satellitesPayload";

const NOW = Date.parse(SATELLITES_SCENARIO_UTC);
const DAY_MS = 86_400_000;
const views = new Map(SATELLITE_GROUP_IDS.map((id) => [id, buildSatellitesScenario(id)]));
const dynamicDataLifecycle = {
  getPreparedSatellites: (group: SatelliteGroupId) => views.get(group) ?? null,
} as unknown as DynamicDataLifecycleAttachment;

function show(
  groups: readonly SatelliteGroupId[],
  more: { areas?: SatelliteAreas; issDrawn?: boolean; clicked?: string; afterMs?: number } = {},
): SatellitesPayload {
  const layer = createSatellitesLayer({
    presentation: normalizeSatellitesPresentation({
      groups: Object.fromEntries(
        SATELLITE_GROUP_IDS.map((id) => [id, { shown: groups.includes(id) }]),
      ),
      areas: more.areas,
    }),
    issDrawn: more.issDrawn,
  });
  const time = createTimeContext(NOW + (more.afterMs ?? 0), 0, false, { dynamicDataLifecycle });
  const { data } = layer.getState({ ...time, clickedSatellite: more.clicked });
  if (!isSatellitesPayload(data)) throw new Error("no satellites");
  return data;
}
const idsOf = ({ satellites }: SatellitesPayload) => satellites.map(({ satellite }) => satellite.id);

describe("satellites layer", () => {
  it("draws Tiangong without the ships and the other station in its list", () => {
    const shown = show(["tiangong", "hubble"]);
    expect(idsOf(shown)).toEqual([TIANGONG_CATALOGUE_NUMBER, HUBBLE_CATALOGUE_NUMBER]);
    expect(shown.nearStations.length).toBeGreaterThan(1);
    for (const { area, path } of shown.satellites) {
      expect(area).not.toBeNull();
      expect(path!.length).toBeGreaterThan(100);
    }
  });

  it("draws one that is in several groups once", () => {
    const ids = idsOf(show(SATELLITE_GROUP_IDS));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(400);
  });

  it("leaves the ISS to its own layer while that is on", () => {
    expect(idsOf(show(["bright"]))).toContain(ISS_CATALOGUE_NUMBER);
    expect(idsOf(show(["bright"], { issDrawn: true }))).not.toContain(ISS_CATALOGUE_NUMBER);
  });

  it("gives the clicked one its area and way ahead, and puts it first", () => {
    const id = idsOf(show(["weather"]))[7]!;
    const [first, ...others] = show(["weather"], { clicked: id }).satellites;
    expect(first!.satellite.id).toBe(id);
    expect(first!.area).not.toBeNull();
    expect(first!.path).not.toBeNull();
    expect(others.every(({ area, path }) => area === null && path === null)).toBe(true);
  });

  it("gives all of them areas, or none", () => {
    expect(show(["weather"], { areas: "all" }).satellites.every(({ area }) => area)).toBe(true);
    expect(show(["hubble"], { areas: "none" }).satellites[0]!.area).toBeNull();
  });

  it("does not show low ones a week from when their orbits were measured", () => {
    const later = show(["hubble", "navigation"], { afterMs: 7 * DAY_MS });
    expect(idsOf(later)).not.toContain(HUBBLE_CATALOGUE_NUMBER);
    expect(idsOf(later).length).toBeGreaterThan(50);
  });
});
