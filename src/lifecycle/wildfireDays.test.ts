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
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { vectorTile } from "./mapboxVectorTile.testkit";
import { keepWildfireDays, readWildfireDay, sightingsOf } from "./wildfireDays";

const DAY_MS = 86_400_000;
const DAY = Date.UTC(2024, 1, 4);
const signal = new AbortController().signal;
const ONE = {
  LATITUDE: -12.25,
  LONGITUDE: 27.5,
  ACQ_DATE: "2024-02-04",
  ACQ_TIME: "08:47",
  CONFIDENCE: "nominal",
  FRP: 17.5,
};

const listOf = (days: string) =>
  new Response(`<Domains><Domain>${days}</Domain></Domains>`, {
    headers: { "content-type": "text/xml" },
  });

/**
 * Answers with one fire for the layers named. The others are not listed, and asking for them all the same
 * fails as it does in a browser. Those in `refused` are listed, but answer with the status.
 */
function server(answering: readonly string[], refused: readonly string[] = [], status = 400) {
  const urls: string[] = [];
  const fetchFn: LiveHttpFetchFn = async (input) => {
    const url = String(input);
    const isOf = (layers: readonly string[]) => layers.some((layer) => url.includes(layer));
    if (url.endsWith(".xml")) {
      return listOf(isOf([...answering, ...refused]) ? "2024-02-04/2024-02-04/P1D" : "");
    }
    urls.push(url);
    if (!isOf([...answering, ...refused])) throw new TypeError("Failed to fetch");
    return isOf(answering)
      ? new Response(vectorTile([ONE]) as Uint8Array<ArrayBuffer>, {
          headers: { "content-type": "application/octet" },
        })
      : new Response("", { status });
  };
  return { urls, fetchFn };
}

describe("the fires of a day", () => {
  it("reads both halves of the world from the best satellite", async () => {
    const { urls, fetchFn } = server(["NOAA20"]);
    const day = await readWildfireDay({ dayMs: DAY, quick: false }, signal, fetchFn);
    const base =
      "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_NOAA20_Thermal_Anomalies_375m_All/default/2024-02-04/500m/0/0/";
    expect(urls).toEqual([`${base}0.mvt`, `${base}1.mvt`]);
    expect([...day!.minute]).toEqual(Array(2).fill((DAY + (8 * 60 + 47) * 60_000) / 60_000));
    expect([day!.lonDeg[0], day!.latDeg[0], day!.powerMw[0]]).toEqual([27.5, -12.25, 17.5]);
  });

  it("takes the next satellite for a day the best one missed", async () => {
    const { urls, fetchFn } = server(["NOAA21"]);
    expect(await readWildfireDay({ dayMs: DAY, quick: false }, signal, fetchFn)).not.toBeNull();
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain("NOAA21");
  });

  it("goes on past a satellite whose listed day is refused", async () => {
    const { urls, fetchFn } = server(["SNPP"], ["NOAA21"]);
    expect(await readWildfireDay({ dayMs: DAY, quick: false }, signal, fetchFn)).not.toBeNull();
    expect(urls[urls.length - 1]).toContain("SNPP");
  });

  it("asks only satellites that flew then, and only for small files when time runs fast", async () => {
    const old = server(["MODIS", "VIIRS"]);
    await readWildfireDay({ dayMs: Date.UTC(2005, 7, 28), quick: false }, signal, old.fetchFn);
    const fast = server(["MODIS", "VIIRS"]);
    await readWildfireDay({ dayMs: DAY, quick: true }, signal, fast.fetchFn);
    for (const { urls } of [old, fast]) {
      expect(urls).toHaveLength(2);
      expect(urls[0]).toContain("MODIS_Combined");
    }
  });

  it("knows a day no satellite has from a server in trouble", async () => {
    const none = server([]);
    expect(await readWildfireDay({ dayMs: DAY, quick: false }, signal, none.fetchFn)).toBeNull();
    const { fetchFn } = server([], ["NOAA20"], 503);
    await expect(readWildfireDay({ dayMs: DAY, quick: false }, signal, fetchFn)).rejects.toThrow();
  });

  it("leaves out what is doubtful, and volcanoes and flares where they are known", () => {
    const kept = { ...ONE, FRP: 1 };
    const { powerMw } = sightingsOf([
      vectorTile([
        kept,
        { ...kept, CONFIDENCE: 30, TYPE: 0 },
        { ...ONE, CONFIDENCE: "low" },
        { ...ONE, CONFIDENCE: "l" },
        { ...ONE, CONFIDENCE: 29 },
        { ...ONE, TYPE: 1 },
        { ...ONE, TYPE: 2 },
      ]),
    ]);
    expect([...powerMw]).toEqual([1, 1]);
  });

  it("puts the sightings of both halves in order of time", () => {
    const at = (ACQ_TIME: string) => vectorTile([{ ...ONE, ACQ_TIME }]);
    const { minute } = sightingsOf([at("12:00"), at("03:00")]);
    expect(minute[1]! - minute[0]!).toBe(9 * 60);
  });
});

describe("keeping days", () => {
  it("keeps a day once it is complete, and reads one that still fills again", async () => {
    let now = DAY + DAY_MS;
    let reads = 0;
    const load = keepWildfireDays(
      async () => {
        reads++;
        return sightingsOf([]);
      },
      () => now,
    );
    const ask = () => load({ dayMs: DAY, quick: false }, signal);
    await ask();
    await ask();
    expect(reads).toBe(2);
    now += 6 * 3_600_000;
    await ask();
    await ask();
    expect(reads).toBe(3);
  });
});
