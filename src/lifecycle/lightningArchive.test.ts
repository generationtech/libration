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
import { lightningArchiveSource } from "./lightningArchive";
import { FIRST_LIGHTNING_MS, type LightningRequest } from "./lightningImages";
import type { ArchiveSlot } from "./productTimeArchive";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = Date.UTC(2027, 0, 2, 5, 7);
const PAST = Date.UTC(2026, 6, 10, 16);
const { signal } = new AbortController();

const plan = (utcMs: number, speed: number) => lightningArchiveSource().plan({ utcMs, speed }, NOW);
const slots = (utcMs: number, speed: number): readonly ArchiveSlot[] => {
  const planned = plan(utcMs, speed);
  if ("none" in planned) throw new Error(planned.none);
  return planned.slots;
};
const minutes = (speed: number) =>
  slots(PAST, speed).map(({ fromMs, toMs }) => (toMs - fromMs) / MINUTE);

describe("which lightning is wanted", () => {
  it("is fewer pictures the faster time runs, and the next ones early", () => {
    expect(minutes(1)).toEqual([5]);
    expect(minutes(60)).toEqual([5, 5]);
    expect(minutes(600)).toEqual([60, 60]);
    expect(minutes(3_600)).toEqual([240, 240]);
  });

  it("is none outside the record, or faster than it arrives", () => {
    expect(plan(FIRST_LIGHTNING_MS - 1, 1)).toEqual({ none: "before" });
    expect(plan(NOW + HOUR, 1)).toEqual({ none: "future" });
    expect(plan(PAST, 21_600)).toEqual({ none: "fast" });
  });

  it("is never later than the middle of what it stands for", async () => {
    const asked: LightningRequest[] = [];
    const source = lightningArchiveSource({
      nowMs: () => NOW,
      load: async (request) => {
        asked.push(request);
        return { pictures: [], satelliteMs: request.atMs, networkMs: null, partly: false };
      },
    });
    for (const speed of [1, 600, 3_600]) await source.load(slots(PAST, speed)[0]!, signal);
    expect(asked.map(({ atMs, stepMs }) => [(atMs - PAST) / MINUTE, stepMs / MINUTE])).toEqual([
      [0, 5],
      [30, 15],
      [120, 30],
    ]);
    expect(await source.load(slots(PAST, 1)[0]!, signal)).toMatchObject({ origin: "archive" });
  });

  it("is nothing when there is none", async () => {
    const source = lightningArchiveSource({ load: async () => null });
    expect(await source.load(slots(PAST, 1)[0]!, signal)).toBeNull();
  });
});
