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
import type { TimeZoneMap } from "../core/timeZoneMap";
import {
  normalizeTimeZonesPresentation,
  type TimeZoneLabelId,
} from "../core/timeZonesPresentation";
import { createTimeZonesLayer } from "./timeZonesLayer";
import { isTimeZonesPayload } from "./timeZonesPayload";

const bounds = { west: 0, east: 0, north: 0, south: 0 };
const timeZoneMap: TimeZoneMap = {
  release: "test",
  areas: [
    { zones: ["Asia/Kolkata"] },
    { zones: ["Asia/Shanghai", "Asia/Urumqi"] },
    { seaOffsetHours: 0 },
    { zones: [] },
  ],
  labels: [0, 1, 2, 3].map((area) => ({ area, lonDeg: area, latDeg: 0, radiusDeg: 5 })),
  lines: [
    { left: 0, right: 1, lonLat: [], bounds },
    { left: 0, right: 2, lonLat: [], bounds },
    { left: 0, right: 3, lonLat: [], bounds },
  ],
};
const now = Date.parse("2026-07-15T09:40:00Z");

function show(labels: TimeZoneLabelId, hour12 = false) {
  const presentation = normalizeTimeZonesPresentation({ labels });
  const { data } = createTimeZonesLayer({ presentation, hour12 }).getState(
    createTimeContext(now, 0, false, { timeZoneMap }),
  );
  if (!isTimeZonesPayload(data)) {
    throw new Error("no time zones");
  }
  return data;
}

describe("time zones layer", () => {
  it("is not visible until the map has loaded", () => {
    expect(createTimeZonesLayer().getState(createTimeContext(now, 0, false)).visible).toBe(false);
  });

  it("tells borders from edges at sea, and leaves out places without a clock", () => {
    const { borders, seaEdges, labels } = show("offset");
    expect([borders.length, seaEdges.length]).toEqual([1, 1]);
    expect(labels.map(({ text, atSea }) => [text, atSea])).toEqual([
      ["+5:30", false],
      ["+6 / +8", false],
      ["UTC", true],
    ]);
  });

  it("can write local times, or nothing", () => {
    expect(show("time").labels.map(({ text }) => text)).toEqual(["15:10", "15:40 / 17:40", "09:40"]);
    expect(show("time", true).labels[0]!.text).toMatch(/^3:10\sPM$/);
    expect(show("none").labels).toEqual([]);
  });

  it("always credits the source of the borders", () => {
    expect(show("none").credit).toContain("OpenStreetMap contributors");
  });
});
