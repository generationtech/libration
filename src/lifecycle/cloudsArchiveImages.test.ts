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

import { createCloudsArchiveImageLoader } from "./cloudsArchiveImages";
import { encodeRgbaPng } from "./cloudsPng";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WALL = Date.UTC(2026, 5, 15, 12);
const SIZE = { width: 64, height: 32 };

type Answer = "image" | "empty" | "none" | "fail";

/** Answers as the map servers do, with images of the size asked for. */
function mapServers(answer: (layer: string, time: string) => Answer = () => "image") {
  const asked: { layer: string; time: string; width: number; bbox: string }[] = [];
  const load = createCloudsArchiveImageLoader({
    fetchFn: async (url) => {
      const query = new Map(
        [...new URL(url).searchParams].map(([key, value]) => [key.toUpperCase(), value]),
      );
      const layer = query.get("LAYERS") ?? "";
      const time = query.get("TIME") ?? "";
      const width = Number(query.get("WIDTH"));
      const height = Number(query.get("HEIGHT"));
      asked.push({ layer, time, width, bbox: query.get("BBOX") ?? "" });
      const kind = answer(layer, time);
      if (kind === "fail") return new Response("busy", { status: 503 });
      if (kind === "none") {
        return new Response("<ServiceException/>", { headers: { "content-type": "text/xml" } });
      }
      const rgba = new Uint8Array(width * height * 4).fill(kind === "image" ? 255 : 0);
      const png = encodeRgbaPng(width, height, rgba) as Uint8Array<ArrayBuffer>;
      return new Response(png, { headers: { "content-type": "image/png" } });
    },
  });
  const at = (atMs: number) =>
    load({ atMs, wallMs: WALL, size: SIZE }, new AbortController().signal);
  return { asked, at };
}

const isWorld = (layer: string) => layer.includes("worldcloudmap");

describe("createCloudsArchiveImageLoader", () => {
  it("shows an old time with the image of the whole world alone, asked for in strips", async () => {
    const { asked, at } = mapServers();
    const image = await at(Date.UTC(2024, 5, 1, 16));
    expect(asked.map(({ bbox }) => bbox)).toEqual([
      "-90,-180,90,-90",
      "-90,-90,90,0",
      "-90,0,90,90",
      "-90,90,90,180",
    ]);
    expect(asked.every(({ layer, width }) => isWorld(layer) && width === 16)).toBe(true);
    expect(image?.record.meta.validTimeMs).toBe(Date.UTC(2024, 5, 1, 15));
    expect(image?.payloadBytes.byteLength).toBeGreaterThan(0);
  });

  it("adds the satellites of each region while they are kept", async () => {
    const { asked, at } = mapServers();
    await at(WALL - 5 * DAY);
    expect(new Set(asked.map(({ layer }) => layer)).size).toBe(5);
  });

  it("does not ask twice for an image that serves two times", async () => {
    const { asked, at } = mapServers();
    await at(Date.UTC(2024, 5, 1, 16));
    await at(Date.UTC(2024, 5, 1, 17));
    expect(asked).toHaveLength(4);
  });

  it("goes back to an earlier image when one is missing", async () => {
    const { at } = mapServers((_, time) => (time.includes("T15") ? "none" : "image"));
    const image = await at(Date.UTC(2024, 5, 1, 16));
    expect(image?.record.meta.validTimeMs).toBe(Date.UTC(2024, 5, 1, 12));
  });

  it("tells a time without images from servers that could not answer", async () => {
    expect(await mapServers(() => "none").at(Date.UTC(2024, 5, 1, 16))).toBeNull();
    expect(await mapServers(() => "empty").at(Date.UTC(2024, 5, 1, 16))).toBeNull();
    await expect(mapServers(() => "fail").at(Date.UTC(2024, 5, 1, 16))).rejects.toThrow();
  });

  it("does without the image of the whole world when the regions cover most of it", async () => {
    const { at } = mapServers((layer) => (isWorld(layer) ? "fail" : "image"));
    expect(await at(WALL - 5 * DAY)).not.toBeNull();
    const few = mapServers((layer) => (layer.includes("msg_fes") ? "image" : "fail"));
    await expect(few.at(WALL - 5 * DAY)).rejects.toThrow();
  });
});
