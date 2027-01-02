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
import type { RgbaImage } from "./precipitationImage";
import { createTrueColorCloudsLoader, type TrueColorCloudsRequest } from "./trueColorCloudsImages";

const NOW = Date.UTC(2026, 2, 20, 12, 3);
const { signal } = new AbortController();
const REQUEST: TrueColorCloudsRequest = { atMs: NOW, wallMs: NOW, widthPx: 512, dayOnly: false };

const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
const LAST = Date.UTC(2026, 2, 20, 11, 50);

/** Stands for a picture of one color. */
type Painted = { width: number; height: number; color: number };

/** Services that answer with the size that was asked for, as text. */
function setup(answer: (url: string) => number | Response = () => 120) {
  const urls: string[] = [];
  const encoded: RgbaImage[] = [];
  const codec: ImageCodec = {
    decode: async (bytes) => {
      const { width, height, color } = JSON.parse(new TextDecoder().decode(bytes)) as Painted;
      const rgba = new Uint8Array(width * height * 4).fill(color);
      for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
      return { width, height, rgba };
    },
    encode: async (image) => {
      encoded.push(image);
      return new Blob([]);
    },
  };
  const fetchFn = async (url: string): Promise<Response> => {
    urls.push(url);
    const xml = { headers: { "content-type": "text/xml" } };
    const given = answer(url);
    if (typeof given !== "number") return given;
    if (url.endsWith(".json")) {
      const basetime = iso(LAST).replace(/\D/g, "");
      return new Response(JSON.stringify([{ basetime }]), { headers: { "content-type": "application/json" } });
    }
    if (url.endsWith(".xml")) return new Response(`<Domain>${iso(LAST)}</Domain>`, xml);
    if (url.includes("GetCapabilities")) {
      return new Response(`<Dimension name="time" default="${iso(LAST)}">x</Dimension>`, xml);
    }
    const query = new URL(url).searchParams;
    const width = Number(query.get("WIDTH") ?? 256);
    const height = Number(query.get("HEIGHT") ?? 256);
    return new Response(JSON.stringify({ width, height, color: given }), {
      headers: { "content-type": "image/jpeg" },
    });
  };
  return { urls, encoded, load: createTrueColorCloudsLoader({ fetchFn, codec }) };
}

const words = () =>
  new Response("<ServiceException/>", { headers: { "content-type": "application/vnd.ogc.se_xml" } });
const times = (urls: string[], what: string) => urls.filter((url) => url.includes(what)).length;

describe("loading clouds in true colors", () => {
  it("joins five satellites and the picture of the day before", async () => {
    const { load, encoded } = setup();
    const clouds = await load(REQUEST, signal);
    expect(clouds?.regions.map(({ region }) => region)).toEqual([
      "goesWest",
      "goesEast",
      "meteosat",
      "indianOcean",
      "himawari",
    ]);
    expect(clouds).toMatchObject({ dailyDayMs: Date.UTC(2026, 2, 19), partly: false });
    expect(clouds?.regions[2]?.takenAtMs).toBe(LAST);
    expect(encoded.map(({ width, height }) => [width, height])).toEqual([
      [512, 256],
      [512, 256],
    ]);
  });

  it("does not fetch again what it still holds", async () => {
    const { load, urls } = setup();
    await load(REQUEST, signal);
    const pictures = () => times(urls, "GetMap") + times(urls, "/REP/ETC/");
    const first = pictures();
    await load(REQUEST, signal);
    expect(pictures()).toBe(first);
  });

  it("takes the picture before when the newest is missing or black", async () => {
    for (const nothing of [words(), 0] as const) {
      const { load } = setup((url) =>
        url.includes("GOES-East") && url.includes(encodeURIComponent(iso(LAST))) ? nothing : 120,
      );
      const clouds = await load(REQUEST, signal);
      expect(clouds?.regions[1]).toEqual({ region: "goesEast", takenAtMs: LAST - 600_000 });
    }
  });

  it("shows the rest when one service fails twice, and says so", async () => {
    const { load, urls } = setup((url) => (url.includes("mtg_fd") ? new Response("", { status: 503 }) : 120));
    const clouds = await load(REQUEST, signal);
    expect(clouds?.partly).toBe(true);
    expect(clouds?.regions.map(({ region }) => region)).not.toContain("meteosat");
    expect(times(urls, "mtg_fd")).toBe(2);
  });

  it("is only the picture of the day when that is asked for", async () => {
    const { load, urls } = setup();
    const atMs = Date.UTC(2015, 8, 2, 12);
    const clouds = await load({ ...REQUEST, atMs, dayOnly: true }, signal);
    expect(clouds).toMatchObject({ night: null, regions: [], dailyDayMs: Date.UTC(2015, 8, 2) });
    expect(urls).toHaveLength(1);
  });

  it("is nothing when no service has any, and fails when none can be read", async () => {
    const empty = setup((url) => (/GetMap|\/REP\/ETC\//.test(url) ? words() : 120));
    expect(await empty.load(REQUEST, signal)).toBeNull();
    const down = setup(() => new Response("", { status: 500 }));
    await expect(down.load(REQUEST, signal)).rejects.toThrow();
  });
});
