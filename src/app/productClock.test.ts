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
import {
  defaultLibrationConfigV2,
  type LibrationConfigV2,
} from "../config/v2/librationConfig";
import { startEventPlaybackSequence } from "../core/eventPlayback/eventPlaybackSequence";
import {
  eventPlaybackLiveLoop,
  eventPlaybackNavigatorForV2,
  eventPlaybackStructuralFingerprint,
  findFirstPlaybackEvent,
} from "./eventPlaybackRuntime";
import { advanceProductClock, createProductClock, type ProductClockHost } from "./productClock";

const REAL = Date.parse("2026-03-01T00:00:00.000Z");
const START = "2030-06-15T12:00:00.000Z";
const START_MS = Date.parse(START);

function demoConfig(startIsoUtc = START, speedMultiplier = 60): LibrationConfigV2 {
  const v2 = defaultLibrationConfigV2();
  v2.data.mode = "demo";
  v2.data.demoTime = { ...v2.data.demoTime, enabled: true, startIsoUtc, speedMultiplier };
  return v2;
}

function hostFor(v2: LibrationConfigV2) {
  return {
    v2: () => v2,
    data: () => v2.data,
    startDemoAt: vi.fn((iso: string) => {
      v2.data.demoTime.startIsoUtc = iso;
    }),
    onEventPlayback: vi.fn(),
  } satisfies ProductClockHost;
}

describe("advanceProductClock", () => {
  it("shows the wall clock and measures the time between frames when Demo is off", () => {
    const clock = createProductClock(REAL);
    const host = hostFor(defaultLibrationConfigV2());
    expect(advanceProductClock(clock, REAL, host)).toEqual({
      realNowMs: REAL,
      nowMs: REAL,
      deltaMs: 0,
      simulated: false,
      liveEnough: true,
    });
    expect(advanceProductClock(clock, REAL + 16, host).deltaMs).toBe(16);
    // The wall clock can step backwards; elapsed time cannot.
    expect(advanceProductClock(clock, REAL - 1000, host).deltaMs).toBe(0);
    expect(clock.productInstantMs).toBe(REAL - 1000);
  });

  it("starts at the Demo time of the settings, before any frame", () => {
    const start = (data: LibrationConfigV2["data"]) => createProductClock(REAL, undefined, data);
    expect(start(demoConfig().data)).toMatchObject({ productInstantMs: START_MS, liveEnough: false });
    expect(start(defaultLibrationConfigV2().data)).toMatchObject({
      productInstantMs: REAL,
      liveEnough: true,
    });
  });

  it("holds a paused Demo instant until resumed, then runs at the Demo speed", () => {
    const clock = createProductClock(REAL, { startIsoUtc: START, speedMultiplier: 60 });
    const host = hostFor(demoConfig());
    expect(clock.liveEnough).toBe(false);
    expect(advanceProductClock(clock, REAL + 5000, host).nowMs).toBe(START_MS);

    clock.pendingTransport = "resume";
    expect(advanceProductClock(clock, REAL + 6000, host)).toMatchObject({
      nowMs: START_MS,
      demoPaused: false,
    });
    const running = advanceProductClock(clock, REAL + 7000, host);
    expect(running).toMatchObject({ nowMs: START_MS + 60_000, deltaMs: 60_000, simulated: true });
    expect(running.demoPaused).toBeUndefined();

    clock.pendingTransport = "pause";
    expect(advanceProductClock(clock, REAL + 8000, host)).toMatchObject({
      nowMs: START_MS + 120_000,
      demoPaused: true,
    });
    expect(advanceProductClock(clock, REAL + 9000, host).nowMs).toBe(START_MS + 120_000);

    clock.pendingTransport = "reset";
    expect(advanceProductClock(clock, REAL + 9000, host)).toMatchObject({
      nowMs: START_MS,
      demoPaused: true,
    });
  });

  it("does not measure elapsed time across turning Demo on or off", () => {
    const clock = createProductClock(REAL);
    const v2 = demoConfig();
    v2.data.demoTime.enabled = false;
    const host = hostFor(v2);
    advanceProductClock(clock, REAL, host);
    v2.data.demoTime.enabled = true;
    expect(advanceProductClock(clock, REAL + 16, host)).toMatchObject({
      nowMs: START_MS,
      deltaMs: 0,
      demoPaused: false,
      liveEnough: false,
    });
    v2.data.demoTime.enabled = false;
    expect(advanceProductClock(clock, REAL + 32, host)).toMatchObject({
      nowMs: REAL + 32,
      deltaMs: 0,
      demoPaused: false,
      liveEnough: true,
    });
  });
});

describe("advanceProductClock with event playback", () => {
  function playing() {
    const v2 = demoConfig();
    const first = findFirstPlaybackEvent(v2);
    const navigator = eventPlaybackNavigatorForV2(v2);
    if (!first || !navigator) throw new Error("the default playback range has no events");
    const started = startEventPlaybackSequence(
      first,
      eventPlaybackLiveLoop(v2),
      eventPlaybackStructuralFingerprint(v2),
      navigator,
    );
    if (started.jumpToIsoUtc === null) throw new Error("expected a start instant");
    v2.data.demoTime.startIsoUtc = started.jumpToIsoUtc;
    const clock = createProductClock(REAL);
    clock.eventPlayback = started.state;
    return { v2, clock, host: hostFor(v2), first, leadInMs: Date.parse(started.jumpToIsoUtc) };
  }

  it("moves to the next event in the same frame that ends the current one", () => {
    const { clock, host, first, leadInMs, v2 } = playing();
    expect(advanceProductClock(clock, REAL, host).nowMs).toBe(leadInMs);
    expect(host.startDemoAt).not.toHaveBeenCalled();

    const untilEnd = (first.transitionEndUtcMs - leadInMs) / v2.data.demoTime.speedMultiplier;
    const frame = advanceProductClock(clock, REAL + untilEnd + 1000, host);
    expect(host.startDemoAt).toHaveBeenCalledTimes(1);
    expect(clock.eventPlayback.current).not.toEqual(first);
    expect(frame.nowMs).toBe(Date.parse(v2.data.demoTime.startIsoUtc));
    expect(host.onEventPlayback).toHaveBeenLastCalledWith(clock.eventPlayback);
  });

  it("pauses and resumes the sequence with the Demo transport", () => {
    const { clock, host } = playing();
    clock.pendingTransport = "pause";
    advanceProductClock(clock, REAL, host);
    expect(clock.eventPlayback.phase).toBe("paused");
    clock.pendingTransport = "resume";
    advanceProductClock(clock, REAL + 16, host);
    expect(clock.eventPlayback.phase).toBe("playing");
  });

  it("stops the sequence when the Demo start is edited", () => {
    const { clock, host, v2 } = playing();
    v2.data.demoTime.startIsoUtc = START;
    advanceProductClock(clock, REAL, host);
    expect(clock.eventPlayback.phase).toBe("inactive");
    expect(host.onEventPlayback).toHaveBeenCalledTimes(1);
    advanceProductClock(clock, REAL + 16, host);
    expect(host.onEventPlayback).toHaveBeenCalledTimes(1);
  });
});
