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
import { normalizeCivilDatesPresentation } from "../core/civilDatesPresentation";
import { createTimeContext } from "../core/time";
import type { TimeZoneMap, TimeZoneMapLine } from "../core/timeZoneMap";
import { createCivilDatesLayer } from "./civilDatesLayer";
import { isCivilDatesPayload } from "./civilDatesPayload";

const line = (left: number, right: number, lonDeg: number): TimeZoneMapLine => ({
  left,
  right,
  lonLat: [new Float32Array([lonDeg, 10, lonDeg, -10])],
  bounds: { west: lonDeg, east: lonDeg, north: 10, south: -10 },
});
const timeZoneMap: TimeZoneMap = {
  release: "test",
  areas: [
    { zones: ["Asia/Kolkata"] },
    { zones: ["Asia/Tokyo"] },
    { zones: ["Asia/Shanghai", "Asia/Urumqi"] },
    { zones: [] },
    { seaOffsetHours: -12 },
  ],
  labels: [],
  lines: [line(0, 1, 100), line(0, 2, 80), line(0, 3, 60), line(1, 4, 170)],
};
const now = Date.parse("2026-07-15T17:20:00Z");

function show(raw: unknown = {}, showCredit?: boolean) {
  const presentation = normalizeCivilDatesPresentation(raw);
  const layer = createCivilDatesLayer({ presentation, showCredit });
  const read = (utcMs: number) => {
    const { data } = layer.getState(createTimeContext(utcMs, 0, false, { timeZoneMap }));
    if (!isCivilDatesPayload(data)) {
      throw new Error("no dates");
    }
    return data;
  };
  return { read, data: read(now) };
}

describe("dates layer", () => {
  it("is not visible until the map has loaded", () => {
    expect(createCivilDatesLayer().getState(createTimeContext(now, 0, false)).visible).toBe(false);
  });

  it("names the date of each area, both where clocks are disputed, none where there are none", () => {
    expect(show().data.dateNames).toEqual(["Wed 15", "Thu 16", "Wed 15 / Thu 16", "", "Wed 15"]);
    expect(show({ showNames: false }).data.dateNames).toEqual([]);
  });

  it("tells the date line from midnight", () => {
    const { dateLine, midnight } = show().data;
    expect(dateLine.map(({ right }) => right)).toEqual([4]);
    expect(midnight.map(({ right }) => right)).toEqual([1, 2]);
  });

  it("tints by date, unless told not to", () => {
    expect(show().data.tinted.length).toBeGreaterThan(0);
    expect(show({ showTint: false }).data.tinted).toEqual([]);
  });

  it("works its lines out again only when a date changes", () => {
    const { read, data } = show();
    expect(read(now + 60_000).midnight).toBe(data.midnight);
    // Midnight in Kolkata is at 18:30 UTC.
    expect(read(Date.parse("2026-07-15T18:30:00Z")).dateNames[0]).toBe("Thu 16");
  });

  it("leaves the credit to another layer that shows it", () => {
    expect(show().data.credit).toContain("OpenStreetMap contributors");
    expect(show({}, false).data.credit).toBeNull();
  });
});
