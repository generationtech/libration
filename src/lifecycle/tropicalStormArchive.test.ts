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
import {
  readEvents,
  readTimeline,
  stormListUrl,
  stormTitle,
  timelineUrl,
  tropicalStormArchiveSource,
} from "./tropicalStormArchive";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 0, 1, 14);
const API = "https://www.gdacs.org/gdacsapi/api";
const { signal } = new AbortController();

const place = (episode: number, hours: number, lon: number, actual = true) => ({
  advisory_number: String(episode),
  actual: actual ? "True" : "False",
  latitude: "-10",
  longitude: String(lon),
  // 70 knots
  wind_speed: "36.01108",
  pressure: "980",
  advisory_datetime: new Date(NOW - DAY + hours * HOUR).toISOString().slice(0, 16).replace("T", " "),
  windrad_nm_34kt_ne: "90",
});
const timeline = (...item: object[]) => ({ channel: { item } });

/** One storm with three bulletins, six hours apart, the last one three hours ago. */
function service(patch: { broken?: boolean; lastHours?: number } = {}) {
  const { broken = false, lastHours = 21 } = patch;
  const urls: string[] = [];
  const hours = [lastHours - 12, lastHours - 6, lastHours];
  const fetchFn = (url: string): Promise<Response> => {
    urls.push(url);
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("SEARCH")) {
      return Promise.resolve(
        Response.json({
          features: [
            { properties: { eventid: 7, episodeid: 3, eventname: "CHOI-WAN-26" } },
            ...(broken ? [{ properties: { eventid: 8, episodeid: 1, eventname: "LOST-26" } }] : []),
          ],
        }),
      );
    }
    if (pathname.endsWith("getepisodedata")) {
      if (searchParams.get("eventid") === "8") return Promise.resolve(new Response("", { status: 500 }));
      const resource = { timeline: `${API}/timeline?episode=${searchParams.get("episodeid")}` };
      return Promise.resolve(Response.json({ properties: { impacts: [{ resource }] } }));
    }
    const episode = Number(searchParams.get("episode"));
    return Promise.resolve(
      Response.json(
        timeline(
          ...hours.slice(0, episode).map((hour, i) => place(i + 1, hour, 178 + i)),
          place(episode, hours[episode - 1]! + 24, -178, false),
        ),
      ),
    );
  };
  const source = tropicalStormArchiveSource({ fetchFn, nowMs: () => NOW });
  const slotAt = (utcMs: number, speed = 0): ArchiveSlot => {
    const plan = source.plan({ utcMs, speed }, NOW);
    if ("none" in plan) throw new Error(plan.none);
    return plan.slots[0]!;
  };
  return { source, slotAt, urls };
}

describe("which storms are wanted", () => {
  const { source } = service();
  const plan = (utcMs: number, speed = 1) => source.plan({ utcMs, speed }, NOW);

  it("are those of now for the present and the days to come", () => {
    const slots = plan(NOW);
    expect(slots).toMatchObject({ slots: [{ fromMs: Date.UTC(2027, 0, 1, 12) }] });
    expect(plan(NOW + 5 * DAY)).toEqual(slots);
  });

  it("are those of six hours before, and the next six in the way that time runs", () => {
    const from = (speed: number) => {
      const then = plan(Date.UTC(2024, 9, 8, 13), speed);
      return "slots" in then ? then.slots.map(({ fromMs }) => new Date(fromMs).getUTCHours()) : then;
    };
    expect(from(0)).toEqual([12]);
    expect(from(60)).toEqual([12, 18]);
    expect(from(-60)).toEqual([12, 6]);
  });

  it("are those of ten days at once when time runs fast", () => {
    const then = plan(Date.UTC(2024, 9, 8), 10_000);
    expect("slots" in then && then.slots[0]!.toMs - then.slots[0]!.fromMs).toBe(10 * DAY);
    expect(plan(Date.UTC(2024, 9, 8), 100_000)).toEqual({ none: "fast" });
  });

  it("are none before 2013 without the record, or far ahead", () => {
    expect(plan(Date.UTC(2012, 11, 31))).toEqual({ none: "before" });
    expect(plan(NOW + 11 * DAY)).toEqual({ none: "future" });
  });

  it("are asked for by day", () => {
    expect(stormListUrl(Date.UTC(2024, 9, 7), Date.UTC(2024, 9, 8))).toMatch(
      /eventlist=TC&.*fromdate=2024-10-07&todate=2024-10-09$/,
    );
  });
});

describe("the record of past storms", () => {
  const asked: number[][] = [];
  const source = tropicalStormArchiveSource({
    fetchFn: () => Promise.reject(new Error("The record needs no network")),
    nowMs: () => NOW,
    loadRecord: () =>
      Promise.resolve({
        stormsBetween: (...range) => {
          asked.push(range);
          return [];
        },
      }),
  });
  const kindAt = (utcMs: number, speed = 1) => {
    const plan = source.plan({ utcMs, speed }, NOW);
    return "none" in plan ? plan.none : plan.slots[0]!.key.split(":")[0];
  };

  it("serves 1980 to 2012 at any speed", () => {
    expect(kindAt(Date.UTC(1979, 11, 31))).toBe("before");
    expect([0, 1, 86_400, -604_800].map((speed) => kindAt(Date.UTC(2005, 7, 28), speed))).toEqual(
      Array(4).fill("record"),
    );
  });

  it("serves the years after that only when time runs fast", () => {
    expect(kindAt(Date.UTC(2024, 9, 8), 60)).toBe("then");
    expect(kindAt(Date.UTC(2024, 9, 8), 604_800)).toBe("record");
    expect(kindAt(Date.UTC(2026, 9, 8), 604_800)).toBe("fast");
  });

  it("is read for the whole slot, and says where it is from", async () => {
    const plan = source.plan({ utcMs: Date.UTC(2005, 7, 28), speed: -86_400 }, NOW);
    if ("none" in plan) throw new Error(plan.none);
    const [slot, next] = plan.slots;
    expect(next!.toMs).toBe(slot!.fromMs);
    expect(await source.load(slot!, signal)).toEqual({ storms: [], readAtMs: NOW, isRecord: true });
    expect(asked).toEqual([[slot!.fromMs, slot!.toMs]]);
  });
});

describe("loading storms", () => {
  it("gives the track of the last bulletin and its forecast, over 180°", async () => {
    const { source, slotAt } = service();
    const view = await source.load(slotAt(NOW), signal);
    expect(view?.storms).toMatchObject([{ id: "gdacs-7", name: "Choi-Wan", isOver: false }]);
    const { track, forecast, issuedMs } = view!.storms[0]!;
    expect(track.map(({ lonDeg }) => lonDeg)).toEqual([178, 179, 180]);
    expect(forecast.map(({ lonDeg }) => lonDeg)).toEqual([182]);
    expect(issuedMs).toBe(NOW - 3 * HOUR);
    expect(track[0]!.windKt).toBeCloseTo(70, 1);
  });

  it("gives a past time the forecast as it stood then", async () => {
    const { source, slotAt } = service();
    const view = await source.load(slotAt(NOW - 7 * HOUR), signal);
    expect(view!.storms[0]).toMatchObject({ issuedMs: NOW - 9 * HOUR });
    expect(view!.storms[0]!.track).toHaveLength(3);
    expect(view!.storms[0]!.forecast[0]!.timeMs).toBe(NOW + 15 * HOUR);
  });

  it("does not read the same bulletin twice", async () => {
    const { source, slotAt, urls } = service();
    await source.load(slotAt(NOW), signal);
    const before = urls.length;
    await source.load(slotAt(NOW), signal);
    expect(urls.length - before).toBe(1);
  });

  it("leaves out a storm that is over, in the present", async () => {
    const { source, slotAt } = service({ lastHours: -2 });
    expect((await source.load(slotAt(NOW), signal))?.storms).toEqual([]);
  });

  it("shows the others when one cannot be read", async () => {
    const { source, slotAt } = service({ broken: true });
    expect((await source.load(slotAt(NOW), signal))?.storms.map(({ name }) => name)).toEqual(["Choi-Wan"]);
  });

  it("takes an empty answer for no storms", async () => {
    const fetchFn = () => Promise.resolve(new Response(null, { status: 204 }));
    const source = tropicalStormArchiveSource({ fetchFn, nowMs: () => NOW });
    expect((await source.load(service().slotAt(NOW), signal))?.storms).toEqual([]);
  });
});

describe("what the service answers", () => {
  it("has names in capitals, with the year", () => {
    expect(["MILTON-24", "CHOI-WAN-26", "THREE-24"].map(stormTitle)).toEqual(["Milton", "Choi-Wan", "Three"]);
  });

  it("may be missing things", () => {
    expect(readEvents(null)).toEqual([]);
    expect(readEvents({ features: [{ properties: { eventid: "x" } }] })).toEqual([]);
    expect(() => readTimeline({})).toThrow("not a track");
    expect(readTimeline(timeline({ actual: "True", latitude: "x" })).track).toEqual([]);
  });

  it("does not send the map to another site", () => {
    const at = (url: string) => ({ properties: { impacts: [{ resource: { timeline: url } }] } });
    expect(timelineUrl(at(`${API}/timeline`))).toBe(`${API}/timeline`);
    expect(() => timelineUrl(at("https://example.com/timeline"))).toThrow();
  });
});
