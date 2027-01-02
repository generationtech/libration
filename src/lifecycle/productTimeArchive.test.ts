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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { earthquakeArchiveSource, earthquakeArchiveUrl } from "./earthquakeArchive";
import {
  createProductTimeArchive,
  regularSlots,
  type ArchiveSource,
  type FollowedTime,
} from "./productTimeArchive";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 5, 15, 12);

type Load = { key: string; signal: AbortSignal; done: (view: string | null) => void; fail: () => void };

function setup(overrides: Partial<ArchiveSource<string>> = {}) {
  const loads: Load[] = [];
  const discarded: string[] = [];
  let time: FollowedTime = { utcMs: NOW - 10 * HOUR, speed: 0 };
  const archive = createProductTimeArchive<string>({
    plan: ({ utcMs, speed }, wallMs) =>
      utcMs > wallMs ? { none: "future" } : { slots: regularSlots(utcMs, HOUR, speed > 1 ? 1 : 0) },
    load: ({ key }, signal) =>
      new Promise((resolve, reject) => {
        loads.push({ key, signal, done: resolve, fail: () => reject(new Error("no")) });
      }),
    discard: (view) => discarded.push(view),
    retain: 3,
    holdMs: HOUR,
    minGapMs: 0,
    settleMs: 0,
    refreshMs: 5 * 60_000,
    ...overrides,
  });
  return {
    archive,
    loads,
    discarded,
    show: (next: Partial<FollowedTime>) => {
      time = { ...time, ...next };
    },
    follow: () => archive.follow(() => time),
    view: () => archive.viewAt(time.utcMs, Date.now()),
    status: () => archive.statusAt(time.utcMs, Date.now()),
  };
}

describe("following the shown time through an archive", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const settle = () => vi.advanceTimersByTimeAsync(600);

  it("loads the slot shown, once", async () => {
    const { archive, loads, follow, view, status } = setup();
    expect(archive.isFollowing()).toBe(false);
    follow();
    await settle();
    expect(status()).toBe("loading");
    expect(loads).toHaveLength(1);
    loads[0]!.done("a");
    await settle();
    expect(view()).toBe("a");
    expect(status()).toBe("shown");
    expect(loads).toHaveLength(1);
  });

  it("waits until a dragged time holds still, and drops a request no longer wanted", async () => {
    const { loads, show, follow } = setup();
    follow();
    for (let i = 0; i < 8; i++) {
      show({ utcMs: NOW - (i + 2) * HOUR });
      await vi.advanceTimersByTimeAsync(250);
    }
    expect(loads).toHaveLength(0);
    await settle();
    expect(loads).toHaveLength(1);
    show({ utcMs: NOW - 90 * DAY });
    await settle();
    expect(loads[0]!.signal.aborted).toBe(true);
    expect(loads).toHaveLength(2);
  });

  it("reads ahead while playing and shows the last view until the next is in", async () => {
    const { loads, show, follow, view, status } = setup();
    show({ speed: 60 });
    follow();
    await settle();
    loads[0]!.done("a");
    await settle();
    expect(loads).toHaveLength(2);
    show({ utcMs: NOW - 9 * HOUR });
    expect(view()).toBe("a");
    expect(status()).toBe("loading");
    loads[1]!.done("b");
    await settle();
    expect(view()).toBe("b");
  });

  it("lets a late request finish while playing, for as long as its view could be shown", async () => {
    const { loads, show, follow, view } = setup({ holdMs: 2 * HOUR });
    show({ speed: 3_600 });
    follow();
    await settle();
    show({ utcMs: NOW - 7.5 * HOUR });
    await settle();
    expect(loads).toHaveLength(1);
    expect(loads[0]!.signal.aborted).toBe(false);
    loads[0]!.done("late");
    await settle();
    expect(view()).toBe("late");
    expect(loads).toHaveLength(2);
    show({ utcMs: NOW - 2 * HOUR });
    await settle();
    expect(loads[1]!.signal.aborted).toBe(true);
  });

  it("shows nothing far from what it holds", async () => {
    const { loads, show, follow, view } = setup();
    follow();
    await settle();
    loads[0]!.done("a");
    await settle();
    show({ utcMs: NOW - 5 * HOUR });
    expect(view()).toBeNull();
  });

  it("tells an empty slot, a failure, and the future apart", async () => {
    const { loads, show, follow, status } = setup();
    follow();
    await settle();
    loads[0]!.done(null);
    await settle();
    expect(status()).toBe("missing");
    show({ utcMs: NOW - 3 * HOUR });
    await settle();
    loads[1]!.fail();
    await settle();
    expect(status()).toBe("error");
    expect(loads).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(loads).toHaveLength(3);
    show({ utcMs: NOW + HOUR });
    expect(status()).toBe("future");
  });

  it("reads a slot again while it may still be filling", async () => {
    const { loads, show, follow, view } = setup();
    show({ utcMs: NOW - 60_000 });
    vi.setSystemTime(NOW - 30_000);
    follow();
    await settle();
    loads[0]!.done("early");
    await vi.advanceTimersByTimeAsync(5 * 60_000 + 1_000);
    expect(loads).toHaveLength(2);
    loads[1]!.done("late");
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(view()).toBe("late");
    expect(loads).toHaveLength(2);
  });

  it("keeps a few slots and releases the rest", async () => {
    const { archive, loads, discarded, show, follow } = setup();
    follow();
    for (let i = 0; i < 5; i++) {
      show({ utcMs: NOW - (i + 1) * HOUR });
      await settle();
      loads[i]!.done(`v${i}`);
      await settle();
    }
    expect(discarded).toEqual(["v0", "v1"]);
    archive.dispose();
    expect(discarded).toHaveLength(5);
  });

  it("shows the detailed of two that stand for the same time, as soon as it is there", async () => {
    const { loads, follow, view } = setup({
      plan: ({ utcMs }) => ({
        slots: [
          ...regularSlots(utcMs, HOUR, 0),
          ...regularSlots(utcMs, HOUR, 0, "fine").map((slot) => ({ ...slot, isDetailed: true as const })),
        ],
      }),
    });
    follow();
    await settle();
    loads[0]!.done("quick");
    await settle();
    expect(view()).toBe("quick");
    loads[1]!.done("detailed");
    await settle();
    expect(view()).toBe("detailed");
  });

  it("stops when no longer followed", async () => {
    const { archive, loads, follow } = setup();
    follow();
    await settle();
    archive.follow(null);
    expect(loads[0]!.signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(loads).toHaveLength(1);
  });
});

describe("the earthquake catalogue", () => {
  const source = earthquakeArchiveSource();
  const at = Date.UTC(2017, 7, 21, 18);
  const slots = (speed: number) => {
    const plan = source.plan({ utcMs: at, speed }, NOW);
    return "slots" in plan ? plan.slots : [];
  };

  it("asks for the day shown and the day before", () => {
    const url = new URL(earthquakeArchiveUrl(slots(0)[0]!));
    expect(url.searchParams.get("starttime")).toBe("2017-08-20T00:00:00");
    expect(url.searchParams.get("endtime")).toBe("2017-08-22T00:00:00");
    expect(url.searchParams.has("minmagnitude")).toBe(false);
  });

  it("asks for longer spans of larger events when playing fast", () => {
    expect(slots(3_600)).toHaveLength(2);
    const [slot] = slots(604_800);
    expect(slot!.toMs - slot!.fromMs).toBe(32 * DAY);
    expect(new URL(earthquakeArchiveUrl(slot!)).searchParams.get("minmagnitude")).toBe("4.5");
  });

  it("has nothing for the future", () => {
    expect(source.plan({ utcMs: NOW + 1, speed: 1 }, NOW)).toEqual({ none: "future" });
  });

  it("marks what it reads as archived", async () => {
    const body = JSON.stringify({
      type: "FeatureCollection",
      features: [
        { id: "a", geometry: { type: "Point", coordinates: [10, 20] }, properties: { time: at, mag: 5 } },
      ],
    });
    const view = await earthquakeArchiveSource({
      fetchFn: async () =>
        new Response(body, { headers: { "content-type": "application/json" } }),
    }).load(slots(0)[0]!, new AbortController().signal);
    expect(view).toMatchObject({ origin: "archive", features: [{ id: "a", lonDeg: 10, latDeg: 20 }] });
  });
});
