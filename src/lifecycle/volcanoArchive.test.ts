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
import type { ArchiveSlot } from "./productTimeArchive";
import { eruptionFeatures, volcanoArchiveSource, volcanoListUrl, volcanoName } from "./volcanoArchive";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 30, 14);
const { signal } = new AbortController();
const planAt = (utcMs: number) => volcanoArchiveSource().plan({ utcMs, speed: 1 }, NOW);
const slotAt = (utcMs: number): ArchiveSlot => {
  const plan = planAt(utcMs);
  if ("none" in plan) throw new Error(plan.none);
  expect(plan.slots).toHaveLength(1);
  return plan.slots[0]!;
};
const event = (patch: object = {}) => ({
  id: "EONET_1",
  title: "Etna Volcano, Italy",
  closed: null,
  sources: [{ id: "SIVolcano", url: "https://volcano.si.edu/volcano.cfm?vn=211060" }],
  geometry: [{ date: "2026-10-25T00:00:00Z", type: "Point", coordinates: [15.004, 37.734] }],
  ...patch,
});
const read = (patch?: object) => eruptionFeatures({ events: [event(patch)] })[0];

describe("which list of eruptions is wanted", () => {
  it("is the short one of open events today, and the whole one before", () => {
    expect(volcanoListUrl(slotAt(NOW))).toBe(
      "https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&status=open",
    );
    expect(volcanoListUrl(slotAt(Date.UTC(1980, 4, 18)))).toBe(
      "https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&status=all&start=1980-01-01&end=2026-12-30",
    );
  });

  it("is the same for every past time, so that running through years loads it once", () => {
    expect(slotAt(Date.UTC(1991, 5, 15)).key).toBe(slotAt(Date.UTC(2021, 8, 20)).key);
  });

  it("is none before 1980 and in the future", () => {
    expect(planAt(Date.UTC(1979, 11, 31))).toEqual({ none: "before" });
    expect(planAt(NOW + 48 * HOUR)).toEqual({ none: "future" });
  });
});

describe("the list of eruptions", () => {
  it("gives the volcano, its place and its days, the last one included", () => {
    expect(read({ closed: "2026-11-02T00:00:00Z" })).toEqual({
      id: "EONET_1",
      lonDeg: 15.004,
      latDeg: 37.734,
      validTimeMs: Date.UTC(2026, 9, 25),
      properties: { volcanoId: "211060", name: "Etna", endMs: Date.UTC(2026, 10, 3) },
    });
    expect(read()?.properties?.endMs).toBeNull();
  });

  it("does not end an eruption before it starts", () => {
    expect(read({ closed: "2026-10-01T00:00:00Z" })?.properties?.endMs).toBe(Date.UTC(2026, 9, 26));
  });

  it("puts one given as an area in its middle", () => {
    const ring = [[10, 20], [12, 20], [12, 24], [10, 24], [10, 20]];
    const geometry = [{ date: "2017-01-01T00:00:00Z", type: "Polygon", coordinates: [ring] }];
    expect(read({ geometry })).toMatchObject({ lonDeg: 11, latDeg: 22 });
  });

  it("leaves out events without a place or a day", () => {
    expect(read({ geometry: [] })).toBeUndefined();
    expect(read({ geometry: [{ date: "2017-01-01", coordinates: [] }] })).toBeUndefined();
    expect(read({ geometry: [{ date: "soon", coordinates: [1, 2] }] })).toBeUndefined();
    expect(read({ geometry: [{ date: "2017-01-01", coordinates: [999, 2] }] })).toBeUndefined();
  });

  it("knows a volcano without a number by its event", () => {
    expect(read({ sources: [] })?.properties?.volcanoId).toBe("EONET_1");
  });

  it("is refused when it is no list", () => {
    expect(() => eruptionFeatures({ error: "down" })).toThrow();
  });

  it.each([
    ["Etna Volcano, Italy, May 2016", "Etna"],
    ["Hunga Tonga-Hunga Ha&#039;apai Volcano, Tonga", "Hunga Tonga-Hunga Ha’apai"],
    ["Santa\u00a0Maria Volcano, Guatemala", "Santa Maria"],
    ["Ruby Submarine Volcano", "Ruby"],
    ["Bogoslof Volcano (submarine), Alaska", "Bogoslof"],
    ["Shinmoedake, Kirishimayama Volcano, Japan", "Shinmoedake"],
    ["Volcano", "Volcano"],
  ])("shortens %j to %j", (title, name) => {
    expect(volcanoName(title)).toBe(name);
  });
});

describe("a loaded list", () => {
  const load = (response: () => Response) =>
    volcanoArchiveSource({ nowMs: () => NOW, fetchFn: () => Promise.resolve(response()) }).load(
      slotAt(NOW),
      signal,
    );

  it("becomes a view of the present", async () => {
    const view = await load(() => Response.json({ events: [event()] }));
    expect(view).toMatchObject({ origin: "archive", validTimeMs: NOW, features: [{ id: "EONET_1" }] });
  });

  it("is read though the service labels it as a news feed", async () => {
    const headers = { "content-type": "application/rss+xml; charset=utf-8" };
    const view = await load(() => Response.json({ events: [event()] }, { headers }));
    expect(view?.features).toHaveLength(1);
  });

  it("fails when the service does", async () => {
    await expect(load(() => new Response("busy", { status: 503 }))).rejects.toThrow();
    await expect(load(() => new Response("<rss>", { headers: { "content-type": "application/rss+xml" } }))).rejects.toThrow();
  });
});
