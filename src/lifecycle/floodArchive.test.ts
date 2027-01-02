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
import { floodArchiveSource, floodFeatures, floodListUrl, floodsOfView } from "./floodArchive";
import type { ArchiveSlot } from "./productTimeArchive";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 30, 14);
const TODAY = Date.UTC(2026, 11, 30);
const { signal } = new AbortController();
const planAt = (utcMs: number, speed = 0) => floodArchiveSource().plan({ utcMs, speed }, NOW);
const slotsAt = (utcMs: number, speed?: number): readonly ArchiveSlot[] => {
  const plan = planAt(utcMs, speed);
  if ("none" in plan) throw new Error(plan.none);
  return plan.slots;
};
const flood = (patch: object = {}, coordinates: unknown = [101.5, 16]) => ({
  geometry: { type: "Point", coordinates },
  properties: {
    eventtype: "FL",
    eventid: 1100,
    alertlevel: "Orange",
    fromdate: "2026-12-20T01:00:00",
    todate: "2026-12-28T13:00:00",
    iscurrent: "false",
    country: "Laos,  Thailand\u00a0",
    url: { report: "https://www.gdacs.org/report.aspx?eventid=1100" },
    ...patch,
  },
});
const read = (patch?: object, coordinates?: unknown) =>
  floodFeatures({ features: [flood(patch, coordinates)] })[0];

describe("which list of floods is wanted", () => {
  it("is that of today now, from some days back", () => {
    const [slot, ...more] = slotsAt(NOW, 1);
    expect(more).toEqual([]);
    expect(slot!.fromMs).toBe(TODAY);
    expect(floodListUrl(slot!)).toBe(
      "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=FL&alertlevel=Green;Orange;Red&fromDate=2026-12-23&toDate=2026-12-31&pagenumber=1",
    );
  });

  it("is that of ten days before, which one request serves", () => {
    const [slot, ...more] = slotsAt(Date.UTC(2010, 7, 1));
    expect(more).toEqual([]);
    expect(slot!.toMs - slot!.fromMs).toBe(10 * DAY);
    expect(slotsAt(slot!.toMs - 1)).toEqual([slot]);
  });

  it("is also the next one while time moves, either way", () => {
    const [now, next] = slotsAt(Date.UTC(2010, 7, 1), 3600);
    expect(next!.fromMs).toBe(now!.toMs);
    const [, earlier] = slotsAt(Date.UTC(2010, 7, 1), -3600);
    expect(earlier!.toMs).toBe(now!.fromMs);
  });

  it("does not reach past the start of today, which has its own", () => {
    for (const { fromMs, toMs } of slotsAt(TODAY - 1, 3600)) {
      expect(fromMs).toBeLessThan(TODAY);
      expect(toMs).toBeLessThanOrEqual(TODAY);
    }
  });

  it("is none before 1985, in the future, and when time runs too fast", () => {
    expect(planAt(Date.UTC(1984, 11, 31))).toEqual({ none: "before" });
    expect(planAt(NOW + 2 * DAY)).toEqual({ none: "future" });
    expect(planAt(Date.UTC(2010, 7, 1), 604_800)).toEqual({ none: "fast" });
    expect(planAt(Date.UTC(2010, 7, 1), 86_400)).toHaveProperty("slots");
  });
});

describe("the list of floods", () => {
  it("gives the place, the countries, the alert, and the days, the last one included", () => {
    expect(read()).toEqual({
      id: "gdacs-1100",
      lonDeg: 101.5,
      latDeg: 16,
      validTimeMs: Date.UTC(2026, 11, 20),
      properties: {
        countries: ["Laos", "Thailand"],
        alert: "orange",
        endMs: Date.UTC(2026, 11, 29),
        page: "https://www.gdacs.org/report.aspx?eventid=1100",
      },
    });
  });

  it("has no end for a flood that goes on, whose last day is behind", () => {
    expect(read({ iscurrent: "true" })?.properties?.endMs).toBeNull();
  });

  it("gives one of a single day that day", () => {
    const only = "2008-06-01T00:00:00";
    expect(read({ fromdate: only, todate: only })?.properties?.endMs).toBe(Date.UTC(2008, 5, 2));
  });

  it("links to nothing but the service itself", () => {
    for (const report of ["https://example.com/", "javascript:alert(1)", "https://www.gdacs.org.example.com/"]) {
      expect(read({ url: { report } })?.properties?.page).toBeNull();
    }
  });

  it("takes an unknown alert for the lowest", () => {
    expect(read({ alertlevel: "RED" })?.properties?.alert).toBe("red");
    expect(read({ alertlevel: undefined })?.properties?.alert).toBe("green");
  });

  it("leaves out what has no place or day, or is no flood", () => {
    expect(read({}, [])).toBeUndefined();
    expect(read({}, [999, 2])).toBeUndefined();
    expect(read({ fromdate: "soon" })).toBeUndefined();
    expect(read({ eventtype: "TC" })).toBeUndefined();
  });

  it("is refused when it is no list", () => {
    expect(() => floodFeatures({ error: "down" })).toThrow();
  });
});

describe("a loaded list", () => {
  const load = (fetchFn: (url: string) => Response) =>
    floodArchiveSource({ nowMs: () => NOW, fetchFn: (url) => Promise.resolve(fetchFn(url)) }).load(
      slotsAt(NOW)[0]!,
      signal,
    );

  it("becomes a view of the present", async () => {
    const view = await load(() => Response.json({ features: [flood()] }));
    expect(view).toMatchObject({ origin: "archive", validTimeMs: NOW });
    expect(floodsOfView(view!)).toMatchObject([
      { id: "gdacs-1100", lonDeg: 101.5, startMs: Date.UTC(2026, 11, 20), alert: "orange" },
    ]);
  });

  it("goes on to the next page while one is full", async () => {
    const urls: string[] = [];
    const view = await load((url) => {
      urls.push(url);
      const length = urls.length === 1 ? 100 : 3;
      return Response.json({ features: Array.from({ length }, () => flood()) });
    });
    expect(urls.map((url) => new URL(url).searchParams.get("pagenumber"))).toEqual(["1", "2"]);
    expect(view?.features).toHaveLength(103);
  });

  it("is empty, not missing, when there is no flood", async () => {
    const view = await load(() => new Response(null, { status: 204 }));
    expect(view?.features).toEqual([]);
  });

  it("fails when the service does", async () => {
    await expect(load(() => new Response("busy", { status: 503 }))).rejects.toThrow();
  });
});
