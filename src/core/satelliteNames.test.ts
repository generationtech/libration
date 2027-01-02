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
import { satelliteName } from "./satelliteNames";

describe("satelliteName", () => {
  it.each([
    ["CSS (TIANHE)", "main", "Tiangong", "Chinese space station"],
    ["HST", "main", "Hubble", "Space telescope"],
    ["TIANZHOU-10", "main", "Tianzhou 10", "Spacecraft"],
    ["SZ-23", "main", "Shenzhou 23", "Spacecraft"],
    ["GPS BIIF-3  (PRN 24)", "navigation", "GPS 24", "Navigation satellite, United States"],
    ["GSAT0201 (GALILEO 5)", "navigation", "Galileo 5", "Navigation satellite, European Union"],
    ["COSMOS 2501 (702K)", "navigation", "GLONASS 702K", "Navigation satellite, Russia"],
    ["BEIDOU-3 M1 (C19)", "navigation", "BeiDou C19", "Navigation satellite, China"],
    ["QZS-2 (QZSS/PRN 194)", "navigation", "QZS-2", "Navigation satellite, Japan"],
    ["NVS-01 (IRNSS-1J)", "navigation", "NavIC 1J", "Navigation satellite, India"],
    ["INMARSAT 4-F2 (SOUTHPA*)", "navigation", "Inmarsat 4-F2", "Sends corrections for navigation"],
    ["METEOSAT-9 (MSG-2)", "weather", "Meteosat-9 (MSG-2)", "Weather satellite"],
    ["NOAA 20 (JPSS-1)", "weather", "NOAA 20 (JPSS-1)", "Weather satellite"],
    ["SAUDISAT 1C (SO-50)", "amateur", "Saudisat 1C (SO-50)", "Amateur radio satellite"],
    ["SL-16 R/B", "bright", "Zenit rocket stage", "Left in orbit after a launch"],
    ["CZ-4B R/B", "bright", "Long March 4B rocket stage", "Left in orbit after a launch"],
    ["ARIANE 40+ R/B", "bright", "Ariane 40 rocket stage", "Left in orbit after a launch"],
    ["SL-12 R/B(2)", "bright", "Proton rocket stage", "Left in orbit after a launch"],
    ["AQUA", "bright", "Aqua", "Satellite"],
  ] as const)("reads %s", (raw, group, name, what) => {
    expect(satelliteName(raw, group)).toEqual({ name, what });
  });
});
