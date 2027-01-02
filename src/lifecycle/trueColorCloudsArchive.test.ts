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
import type { ArchiveSlot } from "./productTimeArchive";
import { trueColorCloudsArchiveSource } from "./trueColorCloudsArchive";
import type { TrueColorCloudsRequest } from "./trueColorCloudsImages";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 0, 2, 5, 7);
const YEARS_AGO = Date.UTC(2015, 8, 2, 17);
const { signal } = new AbortController();

const plan = (utcMs: number, speed: number) => trueColorCloudsArchiveSource().plan({ utcMs, speed }, NOW);
const slots = (utcMs: number, speed: number): readonly ArchiveSlot[] => {
  const planned = plan(utcMs, speed);
  if ("none" in planned) throw new Error(planned.none);
  return planned.slots;
};
const minutes = (utcMs: number, speed: number) =>
  slots(utcMs, speed).map(({ fromMs, toMs }) => (toMs - fromMs) / MINUTE);

describe("which pictures of the clouds are wanted", () => {
  it("is the newest now, and a quick one first at another time", () => {
    expect(minutes(NOW, 1)).toEqual([10]);
    expect(minutes(NOW - 5 * DAY, 0)).toEqual([30, 10]);
  });

  it("is fewer the faster time runs, and the next one early", () => {
    expect(minutes(NOW - 5 * DAY, 60)).toEqual([30, 30]);
    expect(minutes(NOW - 5 * DAY, 600)).toEqual([60, 60]);
    expect(minutes(NOW - 5 * DAY, 3_600)).toEqual([1440, 1440]);
  });

  it("is one for each day before the last three months", () => {
    expect(minutes(YEARS_AGO, 0)).toEqual([1440, 1440]);
    expect(slots(YEARS_AGO, 0).map(({ isDetailed }) => isDetailed === true)).toEqual([false, true]);
  });

  it("is none outside the record, or faster than they arrive", () => {
    expect(plan(Date.UTC(2000, 1, 23, 23), 1)).toEqual({ none: "before" });
    expect(plan(NOW + HOUR, 1)).toEqual({ none: "future" });
    expect(plan(YEARS_AGO, 86_400)).toEqual({ none: "fast" });
  });
});

describe("the pictures handed to the map", () => {
  function setup(hasNight: boolean) {
    const asked: TrueColorCloudsRequest[] = [];
    const revokeObjectURL = vi.fn();
    let count = 0;
    const source = trueColorCloudsArchiveSource({
      nowMs: () => NOW,
      load: async (request) => {
        asked.push(request);
        return {
          day: new Blob([], { type: "image/webp" }),
          night: hasNight ? new Blob([]) : null,
          regions: hasNight ? [{ region: "goesEast", takenAtMs: NOW - 27 * MINUTE }] : [],
          dailyDayMs: Date.UTC(2015, 8, 2),
          partly: false,
        };
      },
      createObjectURL: () => `blob:${++count}`,
      revokeObjectURL,
    });
    return { source, asked, revokeObjectURL };
  }

  it("are two for a moment, never asked for later than now, and let go of together", async () => {
    const { source, asked, revokeObjectURL } = setup(true);
    const view = await source.load(slots(NOW, 1)[0]!, signal);
    expect(asked[0]).toEqual({ atMs: NOW - 2 * MINUTE, wallMs: NOW, widthPx: 4096, dayOnly: false });
    expect(view).toMatchObject({
      src: "blob:1",
      nightSrc: "blob:2",
      validTimeMs: NOW - 27 * MINUTE,
      contentType: "image/webp",
    });
    source.discard?.(view!);
    expect(revokeObjectURL.mock.calls).toEqual([["blob:1"], ["blob:2"]]);
  });

  it("are one for a day, quick and then detailed", async () => {
    const { source, asked } = setup(false);
    for (const slot of slots(YEARS_AGO, 0)) {
      const view = await source.load(slot, signal);
      expect(view?.nightSrc).toBeUndefined();
      expect(view?.validTimeMs).toBe(Date.UTC(2015, 8, 2));
    }
    expect(asked.map(({ widthPx, dayOnly }) => [widthPx, dayOnly])).toEqual([
      [2048, true],
      [4096, true],
    ]);
  });
});
