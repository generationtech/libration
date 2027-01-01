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
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import recorded from "./bufrStormTracks.fixture.json";
import { stormRunArchiveSource, stormRunFile, stormRunListUrl } from "./stormRunArchive";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 7, 14);
const START = Date.UTC(2026, 11, 7);
const { signal } = new AbortController();
const file = new Uint8Array(inflateSync(Buffer.from(recorded.allRuns, "base64")));

/** A store that has the forecasts of some times. */
function store(...starts: number[]) {
  const urls: string[] = [];
  const fetchFn = (url: string): Promise<Response> => {
    urls.push(url);
    const prefix = new URL(url).searchParams.get("prefix");
    if (prefix === null) {
      return Promise.resolve(
        new Response(file, { headers: { "content-type": "application/octet-stream" } }),
      );
    }
    const isThere = starts.some((start) => stormRunListUrl(start) === url);
    const items = isThere ? [{ name: `${prefix}ifs/0p25/enfo/20261207000000-360h-enfo-tf.bufr` }] : [];
    return Promise.resolve(Response.json({ items }));
  };
  return { source: stormRunArchiveSource({ fetchFn }), urls };
}
const planAt = (utcMs: number, speed = 1) => store().source.plan({ utcMs, speed }, NOW);

describe("which forecast is wanted", () => {
  it("is the newest one that is out, for now and the days to come", () => {
    expect(planAt(NOW)).toMatchObject({ slots: [{ key: `live:${START}` }] });
    expect(planAt(NOW + 5 * DAY)).toEqual(planAt(NOW));
  });

  it("is the one that was out then, at a past time", () => {
    expect(planAt(Date.UTC(2024, 9, 8, 7))).toMatchObject({
      slots: [{ key: `then:${Date.UTC(2024, 9, 7, 12)}` }],
    });
  });

  it("is none where there is none to have", () => {
    expect(planAt(Date.UTC(2023, 6, 1))).toEqual({ none: "before" });
    expect(planAt(NOW + 11 * DAY)).toEqual({ none: "future" });
    expect(planAt(Date.UTC(2024, 9, 8), 10_000)).toEqual({ none: "fast" });
  });
});

describe("loading a forecast", () => {
  const slot = { key: "live", fromMs: START + 8 * HOUR, toMs: Infinity };

  it("finds the file and reads its storms, once", async () => {
    const { source, urls } = store(START);
    const runs = await source.load(slot, signal);
    expect(runs).toMatchObject({ startMs: START, runCount: 51 });
    expect(urls).toHaveLength(2);
    expect(await source.load(slot, signal)).toBe(runs);
    expect(urls).toHaveLength(2);
  });

  it("makes do with the one before when it is late", async () => {
    const { source, urls } = store(START - 12 * HOUR);
    expect(await source.load(slot, signal)).not.toBeNull();
    expect(urls[1]).toBe(stormRunListUrl(START - 12 * HOUR));
  });

  it("gives nothing when neither is there", async () => {
    expect(await store().source.load(slot, signal)).toBeNull();
  });
});

describe("the file with the tracks", () => {
  const folder = "20241008/00z/";

  it("is that of the physical model that goes furthest", () => {
    const names = [
      "aifs-ens/0p25/enfo/20241008000000-360h-enfo-tf.bufr",
      "ifs/0p25/enfo/20241008000000-240h-enfo-tf.bufr",
      "ifs/0p25/enfo/20241008000000-360h-enfo-tf.bufr",
      "ifs/0p25/enfo/readme.txt",
    ].map((name) => ({ name: folder + name }));
    expect(stormRunFile({ items: names })).toBe(names[2]!.name);
    expect(stormRunFile({ items: [names[0]] })).toBeNull();
    expect(stormRunFile({})).toBeNull();
  });

  it("is looked up by the start of the forecast", () => {
    const { searchParams } = new URL(stormRunListUrl(Date.UTC(2024, 9, 8, 12)));
    expect(searchParams.get("prefix")).toBe("20241008/12z/");
  });
});
