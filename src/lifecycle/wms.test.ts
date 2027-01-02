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
import { newestWmsTimeIn, wmsCapabilitiesUrl, wmsPictureUrl, wmsTimesIn } from "./wms";

describe("a web map service", () => {
  it("is asked for a picture by layer, time, and area", () => {
    const at = { layer: "a:b", type: "image/png", takenAtMs: Date.UTC(2027, 0, 2, 5, 20) };
    const url = new URL(
      wmsPictureUrl("https://maps.example/wms", at, [-70, -35, 70, 35], { width: 140, height: 70 }),
    );
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      REQUEST: "GetMap",
      LAYERS: "a:b",
      CRS: "CRS:84",
      BBOX: "-70,-35,70,35",
      WIDTH: "140",
      HEIGHT: "70",
      TRANSPARENT: "TRUE",
      TIME: "2027-01-02T05:20:00Z",
    });
    expect(wmsCapabilitiesUrl("https://maps.example/wms")).toMatch(/REQUEST=GetCapabilities$/);
  });

  it("tells its newest time, or all of them", () => {
    const range =
      '<Dimension name="time" default="2027-01-02T05:20:00Z" units="ISO8601">2025-05-30T15:00:00.000Z/2027-01-02T05:20:00.000Z/PT5M</Dimension>';
    expect(newestWmsTimeIn(range)).toBe(Date.UTC(2027, 0, 2, 5, 20));
    const list =
      '<Dimension name="time" default="current" units="ISO8601">2027-01-02T05:00:00.000Z,2027-01-02T05:15:00.000Z</Dimension>';
    expect(wmsTimesIn(list)).toEqual([Date.UTC(2027, 0, 2, 5), Date.UTC(2027, 0, 2, 5, 15)]);
    expect(newestWmsTimeIn(list)).toBeNull();
    expect(wmsTimesIn("<Layer/>")).toEqual([]);
  });
});
