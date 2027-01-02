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

import { describe, expect, it, vi } from "vitest";
import { AIR_POLLUTANTS, airQualityAt, type AirPlace } from "../core/airQuality";
import { airQualityArchiveSource, airQualityUrl, readAirQuality } from "./airQualityArchive";
import type { ArchiveSlot } from "./productTimeArchive";

const DAY_MS = 86_400_000;
const WALL = Date.UTC(2027, 0, 2, 12);
const DELHI: AirPlace = { name: "Delhi", lonDeg: 77.209, latDeg: 28.614, isPin: false };
const CAIRO: AirPlace = { name: "Cairo", lonDeg: 31.25, latDeg: 30.05, isPin: false };

const signal = new AbortController().signal;

function sourceFor(places: readonly AirPlace[], answer: (url: URL) => unknown = () => ({})) {
  const fetchFn = vi.fn((url: string) => Promise.resolve(Response.json(answer(new URL(url)))));
  const source = airQualityArchiveSource("cities", {
    loadPlaces: async () => places,
    fetchFn,
    nowMs: () => WALL,
  });
  return { source, fetchFn };
}
const slotsAt = (utcMs: number, speed = 1): readonly ArchiveSlot[] => {
  const plan = sourceFor([]).source.plan({ utcMs, speed }, WALL);
  if ("none" in plan) throw new Error(plan.none);
  return plan.slots;
};
/** One number for each place, the same for each part, at the start of the slot. */
const answerWith = (slot: ArchiveSlot, value: number | null) => (url: URL) => {
  const names = url.searchParams.get("hourly")!.split(",");
  const one = {
    hourly: {
      time: [slot.fromMs / 1000],
      ...Object.fromEntries(names.map((name) => [name, [value]])),
    },
  };
  const count = url.searchParams.get("latitude")!.split(",").length;
  return count === 1 ? one : Array.from({ length: count }, () => one);
};

describe("air quality archive", () => {
  it("says why there is nothing", () => {
    const { source } = sourceFor([]);
    const why = (utcMs: number, speed = 1) => source.plan({ utcMs, speed }, WALL);
    expect(why(Date.UTC(2012, 11, 31))).toEqual({ none: "before" });
    expect(why(WALL + 5 * DAY_MS)).toEqual({ none: "future" });
    expect(why(WALL, 7_200)).toEqual({ none: "fast" });
    expect(why(WALL + 3 * DAY_MS)).toHaveProperty("slots");
  });

  it("reads two weeks at once, and the next ones only shortly before they are reached", () => {
    const [slot, ...more] = slotsAt(WALL - 100 * DAY_MS);
    expect(slot!.toMs - slot!.fromMs).toBe(14 * DAY_MS);
    expect(more).toEqual([]);
    expect(slotsAt(slot!.toMs - 60_000).map(({ fromMs }) => fromMs)).toEqual([slot!.fromMs, slot!.toMs]);
    expect(slotsAt(slot!.fromMs + DAY_MS, -3_600)[1]!.toMs).toBe(slot!.fromMs);
  });

  it("sends places to a tenth of a degree, and no day that may not be asked for", () => {
    const fromMs = Date.UTC(2026, 11, 31);
    const url = new URL(airQualityUrl([DELHI], { key: "a", fromMs, toMs: fromMs + 14 * DAY_MS }, WALL));
    expect(url.searchParams.get("latitude")).toBe("28.6");
    expect(url.searchParams.get("longitude")).toBe("77.2");
    expect(url.searchParams.get("start_date")).toBe("2026-12-31");
    expect(url.searchParams.get("end_date")).toBe("2027-01-07");
    expect(url.searchParams.get("hourly")!.split(",")).toHaveLength(11);
  });

  it("puts each number in its step, whether for one place or for more", async () => {
    const [slot] = slotsAt(WALL - 100 * DAY_MS);
    for (const places of [[DELHI], [DELHI, CAIRO]]) {
      const { source } = sourceFor(places, answerWith(slot!, 61.4));
      const view = (await source.load(slot!, signal))!;
      expect(airQualityAt(view, slot!.fromMs + 1, "european")).toEqual(
        places.map((place) => ({ place, index: 61, cause: AIR_POLLUTANTS[0] })),
      );
      expect(airQualityAt(view, slot!.fromMs + DAY_MS, "european")).toEqual([]);
    }
  });

  it("asks for a hundred places at a time", async () => {
    const [slot] = slotsAt(WALL);
    const places = Array.from({ length: 150 }, () => DELHI);
    const { source, fetchFn } = sourceFor(places, answerWith(slot!, 10));
    expect((await source.load(slot!, signal))!.series).toHaveLength(150);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("asks for Europe alone before the world is known, and for nothing if no place is there", async () => {
    const [slot] = slotsAt(Date.UTC(2018, 6, 20));
    const both = sourceFor([DELHI, CAIRO], answerWith(slot!, 10));
    expect((await both.source.load(slot!, signal))!.series.map(({ place }) => place)).toEqual([CAIRO]);
    const none = sourceFor([DELHI], answerWith(slot!, 10));
    expect(await none.source.load(slot!, signal)).toBeNull();
    expect(none.fetchFn).not.toHaveBeenCalled();
  });

  it("leaves out a place without numbers, and refuses an answer for other places", async () => {
    const [slot] = slotsAt(WALL);
    const { source } = sourceFor([DELHI], answerWith(slot!, null));
    expect(await source.load(slot!, signal)).toBeNull();
    expect(() => readAirQuality([{}, {}], [DELHI], slot!)).toThrow();
    expect(() => readAirQuality({ error: true }, [DELHI], slot!)).toThrow();
  });
});
