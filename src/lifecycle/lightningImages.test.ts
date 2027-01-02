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
import type { ImageCodec } from "./imageCodec";
import { createLightningLoader, readNetworkPicture, readSatellitePicture } from "./lightningImages";
import type { RgbaImage } from "./precipitationImage";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = Date.UTC(2027, 0, 2, 5, 31);
const SATELLITE_LAST = Date.UTC(2027, 0, 2, 5, 20);
const NETWORK_LAST = Date.UTC(2027, 0, 2, 5, 15);
const { signal } = new AbortController();
const REQUEST = { atMs: NOW, wallMs: NOW, stepMs: 5 * MINUTE };

const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
type Color = readonly [number, number, number];

/** A picture with nothing but some pixels of these colors. */
function pictureWith(width: number, height: number, pixels: Record<number, Color>): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (const [i, color] of Object.entries(pixels)) rgba.set([...color, 255], Number(i) * 4);
  return { width, height, rgba };
}

describe("reading a picture of lightning", () => {
  it("finds where each color is, and how much it stands for", () => {
    const { lonDeg, latDeg, strength } = readSatellitePicture(
      pictureWith(140, 140, { 0: [255, 249, 200], [140 * 140 - 1]: [100, 1, 0] }),
    );
    expect([...lonDeg]).toEqual([-69.5, 69.5]);
    expect([...latDeg]).toEqual([69.5, -69.5]);
    expect([...strength]).toEqual([0, 1]);
  });

  it("knows the colors of the network, and ones between them", () => {
    const { strength } = readNetworkPicture(
      pictureWith(360, 105, { 0: [255, 255, 204], 1: [254, 2, 1], 2: [128, 0, 128] }),
    );
    expect(strength[0]).toBe(0);
    expect(strength[1]).toBeCloseTo(7 / 11, 5);
    expect(strength[2]).toBe(1);
  });

  it("keeps the strongest of what is closer together than any map shows", () => {
    const { strength } = readSatellitePicture(
      pictureWith(1400, 1400, { 0: [255, 249, 200], 1: [255, 125, 0] }),
    );
    expect([...strength]).toEqual([0.5]);
  });
});

/** Services with a picture of one flash for every time they list. */
function setup(answer: (url: string) => Response | null = () => null, color: Color | null = [255, 0, 0]) {
  const urls: string[] = [];
  const codec = {
    decode: async () => pictureWith(20, 10, color === null ? {} : { 30: color }),
  } as unknown as ImageCodec;
  const fetchFn = async (url: string): Promise<Response> => {
    urls.push(url);
    const given = answer(url);
    if (given !== null) return given;
    if (url.includes("GetCapabilities")) {
      const isNetwork = url.includes("noaa");
      const times = [30, 15, 0].map((minutes) => iso(NETWORK_LAST - minutes * MINUTE)).join();
      const text = `<Dimension name="time" default="${isNetwork ? "current" : iso(SATELLITE_LAST)}">${times}</Dimension>`;
      return new Response(text, { headers: { "content-type": "text/xml" } });
    }
    return new Response("x", { headers: { "content-type": "image/png" } });
  };
  return { urls, load: createLightningLoader({ fetchFn, codec }) };
}
const down = () => new Response("", { status: 503 });
const pictures = (urls: string[]) => urls.filter((url) => url.includes("GetMap"));
const timesOf = (urls: string[], host: string) =>
  pictures(urls)
    .filter((url) => url.includes(host))
    .map((url) => new URL(url).searchParams.get("TIME")!.slice(11, 16));

describe("loading lightning", () => {
  it("reads the last half hour each service has", async () => {
    const { load, urls } = setup();
    const seen = await load(REQUEST, signal);
    expect(timesOf(urls, "eumetsat")).toEqual(["05:20", "05:15", "05:10", "05:05", "05:00", "04:55"]);
    expect(timesOf(urls, "noaa")).toEqual(["05:15", "05:00"]);
    expect(seen).toMatchObject({
      satelliteMs: SATELLITE_LAST,
      networkMs: NETWORK_LAST,
      partly: false,
    });
    expect(seen!.pictures.map(({ minutesOld }) => minutesOld)).toEqual([0, 5, 10, 15, 20, 25, 0, 15]);
  });

  it("does not fetch again what it still holds", async () => {
    const { load, urls } = setup();
    await load(REQUEST, signal);
    const first = urls.length;
    await load(REQUEST, signal);
    expect(urls).toHaveLength(first);
  });

  it("reads fewer pictures when time runs fast", async () => {
    const { load, urls } = setup();
    await load({ ...REQUEST, stepMs: 15 * MINUTE }, signal);
    expect(timesOf(urls, "eumetsat")).toEqual(["05:20", "05:05"]);
  });

  it("has the satellite alone for the past, and needs no list for it", async () => {
    const { load, urls } = setup();
    const seen = await load({ ...REQUEST, atMs: NOW - 48 * HOUR }, signal);
    expect(seen).toMatchObject({ networkMs: null, partly: false });
    expect(urls).toHaveLength(6);
    expect(urls.every((url) => url.includes("eumetsat"))).toBe(true);
  });

  it("asks a second time, and shows the rest when a service fails twice", async () => {
    let fails = 1;
    const once = setup((url) => (url.includes("noaa") && fails-- > 0 ? down() : null));
    expect(await once.load(REQUEST, signal)).toMatchObject({ networkMs: NETWORK_LAST, partly: false });
    const { load } = setup((url) => (url.includes("noaa") ? down() : null));
    expect(await load(REQUEST, signal)).toMatchObject({
      satelliteMs: SATELLITE_LAST,
      networkMs: null,
      partly: true,
    });
  });

  it("takes a world without lightning for a picture that failed", async () => {
    expect(await setup(() => null, null).load(REQUEST, signal)).toBeNull();
    await expect(setup(down).load(REQUEST, signal)).rejects.toThrow();
  });

  it("leaves out a picture a service has only words for", async () => {
    const { load } = setup((url) =>
      url.includes("GetMap") && url.includes(encodeURIComponent("T05:20"))
        ? new Response("<ServiceException/>", { headers: { "content-type": "text/xml" } })
        : null,
    );
    expect((await load(REQUEST, signal))!.satelliteMs).toBe(SATELLITE_LAST - 5 * MINUTE);
  });
});
