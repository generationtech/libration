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
import { encodeRgbaPng } from "./cloudsPng";
import { precipitationArchiveSource } from "./precipitationArchive";
import {
  createPrecipitationImageLoader,
  newestListedTimeMs,
  paintPrecipitationImage,
  type PaintPrecipitationRequest,
} from "./precipitationArchiveImages";
import type { ArchiveSlot } from "./productTimeArchive";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = Date.UTC(2026, 5, 15, 12, 10);
const NEWEST = Date.UTC(2026, 5, 15, 6, 30);
const THEN = Date.UTC(2005, 7, 28, 12, 5);
const { signal } = new AbortController();

const slots = (utcMs: number, speed: number): ArchiveSlot[] => {
  const plan = precipitationArchiveSource().plan({ utcMs, speed }, NOW);
  if ("none" in plan) throw new Error(plan.none);
  return [...plan.slots];
};
const minutes = (utcMs: number, speed: number) =>
  slots(utcMs, speed).map(({ fromMs, toMs }) => (toMs - fromMs) / MINUTE);

describe("which images of rain and snow are wanted", () => {
  it("is a quick and then a detailed one while time stands still or runs as usual", () => {
    expect(minutes(THEN, 0)).toEqual([60, 30]);
    expect(minutes(NOW, 1)).toEqual([60, 30]);
  });

  it("is fewer the faster time runs, and the next one early", () => {
    expect(minutes(THEN, 60)).toEqual([60, 60]);
    expect(minutes(THEN, -3_600)).toEqual([180, 180]);
    expect(minutes(NOW, 3_600)).toEqual([180]);
  });

  it("is none outside the record", () => {
    const none = (utcMs: number, speed = 1) =>
      precipitationArchiveSource().plan({ utcMs, speed }, NOW);
    expect(none(Date.UTC(1997, 11, 31, 23))).toEqual({ none: "before" });
    expect(none(NOW + HOUR)).toEqual({ none: "future" });
    expect(none(THEN, 21_600)).toEqual({ none: "fast" });
  });
});

describe("the image handed to the map", () => {
  it("carries its own time, and its address is let go of", async () => {
    const revokeObjectURL = vi.fn();
    const source = precipitationArchiveSource({
      nowMs: () => NOW,
      loadImage: async () => ({ takenAtMs: NEWEST, png: new Uint8Array([1]) }),
      createObjectURL: () => "blob:one",
      revokeObjectURL,
    });
    const view = await source.load(slots(NOW, 1)[1]!, signal);
    expect(view).toMatchObject({ src: "blob:one", validTimeMs: NEWEST, origin: "archive" });
    source.discard?.(view!);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:one");
  });
});

describe("finding the image", () => {
  const list = (domain: string) => `<Domains><Domain>${domain}</Domain></Domains>`;

  function setup(newest: string, held: (takenAtMs: number) => boolean = () => true) {
    const asked: PaintPrecipitationRequest[] = [];
    const urls: string[] = [];
    const load = createPrecipitationImageLoader(
      async (request) => {
        asked.push(request);
        return held(request.takenAtMs) ? new Uint8Array([1]) : null;
      },
      async (url) => {
        urls.push(url);
        return new Response(list(newest), { headers: { "content-type": "text/xml" } });
      },
    );
    return { load, asked, urls };
  }

  it("takes the newest one for the present, and fetches it once", async () => {
    const { load, asked, urls } = setup("2026-06-14/2026-06-15T06:30:00Z/PT30M");
    for (let i = 0; i < 3; i++) {
      const image = await load({ atMs: NOW, wallMs: NOW + i * MINUTE, detailed: true }, signal);
      expect(image?.takenAtMs).toBe(NEWEST);
    }
    expect(asked).toEqual([{ takenAtMs: NEWEST, detailed: true }]);
    expect(urls).toHaveLength(3);
  });

  it("takes the one of the time itself for the past, without asking for the newest", async () => {
    const { load, urls } = setup("");
    const image = await load({ atMs: THEN, wallMs: NOW, detailed: false }, signal);
    expect(image?.takenAtMs).toBe(Date.UTC(2005, 7, 28, 12));
    expect(urls).toEqual([]);
  });

  it("takes the one before for a missing half hour, but looks no further than two", async () => {
    const noon = Date.UTC(2005, 7, 28, 12);
    const gap = setup("", (takenAtMs) => takenAtMs < noon);
    const request = { atMs: THEN, wallMs: NOW, detailed: false };
    expect((await gap.load(request, signal))?.takenAtMs).toBe(noon - 30 * MINUTE);
    const empty = setup("", () => false);
    expect(await empty.load(request, signal)).toBeNull();
    expect(empty.asked).toHaveLength(3);
  });

  it("shows none for the present when the newest is half a day old, or there is none", async () => {
    const request = { atMs: NOW, wallMs: NOW, detailed: false };
    expect(await setup("2026-06-14T20:00:00Z").load(request, signal)).toBeNull();
    expect(await setup("").load(request, signal)).toBeNull();
  });

  it("fails when NASA cannot be asked, so that it is tried again", async () => {
    const load = createPrecipitationImageLoader(
      async () => null,
      async () => new Response("", { status: 503 }),
    );
    await expect(load({ atMs: NOW, wallMs: NOW, detailed: false }, signal)).rejects.toThrow();
  });
});

describe("newestListedTimeMs", () => {
  it("reads ranges, single times, and an empty list", () => {
    const read = (domain: string) => newestListedTimeMs(`<Domain>${domain}</Domain>`);
    expect(read("2026-06-14/2026-06-15T06:30:00Z/PT30M")).toBe(NEWEST);
    expect(read("2026-06-15T06:30:00Z,2026-06-14T00:00:00Z/2026-06-14T03:00:00Z/PT30M")).toBe(NEWEST);
    expect(read("")).toBeNull();
    expect(newestListedTimeMs("<Domain/>")).toBeNull();
  });
});

describe("paintPrecipitationImage", () => {
  const answer = (rgba: number[]) => async () =>
    new Response(encodeRgbaPng(2, 2, Uint8Array.from(rgba)) as Uint8Array<ArrayBuffer>, {
      headers: { "content-type": "image/png" },
    });
  const request = { takenAtMs: NEWEST, detailed: true };

  it("tells an empty image, which stands for a missing one, from a painted one", async () => {
    const dry = new Array<number>(16).fill(0);
    expect(await paintPrecipitationImage(request, signal, answer(dry))).toBeNull();
    const wet = [0, 118, 78, 255, ...dry.slice(4)];
    expect((await paintPrecipitationImage(request, signal, answer(wet)))?.length).toBeGreaterThan(0);
  });
});
