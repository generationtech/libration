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
import {
  FIRST_DAILY_MS,
  cloudPictureUrl,
  cloudSourcesFor,
  cloudTimesUrl,
  dailyDayFor,
  dailyLayersFor,
  jmaTileUrl,
  newestTimeIn,
} from "./trueColorCloudsSources";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 0, 2, 5, 7);

describe("which pictures a region has", () => {
  it("is one for day and night, or one for each", () => {
    const goes = cloudSourcesFor("goesEast", NOW, NOW);
    expect(goes.day).toBe(goes.night);
    const indian = cloudSourcesFor("indianOcean", NOW, NOW);
    expect([indian.day.reading, indian.night.reading]).toEqual(["naturalColor", "coldGray"]);
  });

  it("has colors over Japan for the last days only", () => {
    const reading = (atMs: number) => cloudSourcesFor("himawari", atMs, NOW).day.reading;
    expect(reading(NOW - 4 * DAY)).toBe("trueColor");
    expect(reading(NOW - 5 * DAY)).toBe("redLight");
  });
});

describe("addresses", () => {
  const box = [-20, -75, 50, 75] as const;
  const size = { width: 700, height: 1500 };

  it("name the layer, the time, and the part of the world", () => {
    const at = Date.UTC(2027, 0, 2, 5);
    const url = (region: "goesEast" | "meteosat") =>
      new URL(cloudPictureUrl(cloudSourcesFor(region, at, NOW).day, at, box, size)!);
    const gibs = url("goesEast");
    expect(gibs.hostname).toBe("gibs.earthdata.nasa.gov");
    expect(gibs.searchParams.get("LAYERS")).toBe("GOES-East_ABI_GeoColor");
    const eumetsat = url("meteosat");
    expect(eumetsat.searchParams.get("LAYERS")).toBe("mtg_fd:rgb_geocolour");
    for (const { searchParams } of [gibs, eumetsat]) {
      expect(searchParams.get("TIME")).toBe("2027-01-02T05:00:00Z");
      expect(searchParams.get("BBOX")).toBe("-20,-75,50,75");
      expect(searchParams.get("WIDTH")).toBe("700");
    }
    expect(jmaTileUrl(at, 4, 15, 6)).toMatch(/\/20270102050000\/fd\/20270102050000\/REP\/ETC\/4\/15\/6\.jpg$/);
  });
});

describe("the newest time there is", () => {
  const newest = (region: "goesEast" | "indianOcean" | "himawari", text: string, atMs = NOW) =>
    newestTimeIn(cloudSourcesFor(region, atMs, NOW).day, text, atMs);

  it("is read from each kind of list", () => {
    const gibs = "<Domains><Domain>2027-01-02T03:00:00Z/2027-01-02T04:20:00Z/PT10M</Domain></Domains>";
    expect(newest("goesEast", gibs)).toBe(Date.UTC(2027, 0, 2, 4, 20));
    const eumetsat =
      '<Dimension name="time" default="2027-01-02T04:45:00Z" units="ISO8601">2020-01-01T00:00:00.000Z/2027-01-02T04:45:00.000Z/PT15M</Dimension>';
    expect(newest("indianOcean", eumetsat)).toBe(Date.UTC(2027, 0, 2, 4, 45));
    const jma = '[{"basetime":"20270102044000","validtime":"20270102044000"},{"basetime":"20270102052000"}]';
    expect(newest("himawari", jma)).toBe(Date.UTC(2027, 0, 2, 4, 40));
  });

  it("is never after the time shown, and null for an empty list", () => {
    const list = "<Domain>2027-01-01T00:00:00Z/2027-01-02T04:20:00Z/PT10M</Domain>";
    expect(newest("goesEast", list, Date.UTC(2027, 0, 1, 10, 7))).toBe(Date.UTC(2027, 0, 1, 10));
    expect(newest("goesEast", "<Domain></Domain>")).toBeNull();
    expect(newest("himawari", "[]")).toBeNull();
  });

  it("needs no list for the past of Europe and Japan", () => {
    const list = (region: "goesEast" | "meteosat" | "himawari", atMs: number) =>
      cloudTimesUrl(cloudSourcesFor(region, atMs, NOW).day, atMs, NOW);
    expect(list("meteosat", NOW - DAY)).toBeNull();
    expect(list("himawari", NOW - 2 * DAY)).toBeNull();
    expect(list("meteosat", NOW)).toMatch(/GetCapabilities/);
    expect(list("goesEast", NOW - 30 * DAY)).toMatch(/2026-12-03T03:07:00Z--2026-12-03T05:07:00Z/);
  });
});

describe("pictures of a whole day", () => {
  it("come from the best satellites of their time", () => {
    expect(dailyLayersFor(Date.UTC(2027, 0, 1))[0]).toMatch(/NOAA21/);
    expect(dailyLayersFor(Date.UTC(2017, 0, 1))[0]).toMatch(/SNPP/);
    expect(dailyLayersFor(Date.UTC(2005, 0, 1))[0]).toMatch(/Terra.*Aqua/);
    expect(dailyLayersFor(FIRST_DAILY_MS)).toHaveLength(1);
    expect(dailyLayersFor(FIRST_DAILY_MS - DAY)).toEqual([]);
  });

  it("are of the last day that is complete", () => {
    expect(dailyDayFor(NOW, NOW)).toBe(Date.UTC(2026, 11, 31));
    expect(dailyDayFor(NOW, NOW + 2 * HOUR)).toBe(Date.UTC(2027, 0, 1));
    expect(dailyDayFor(Date.UTC(2015, 8, 2, 17), NOW)).toBe(Date.UTC(2015, 8, 2));
  });
});
