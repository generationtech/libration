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
import { appConfigToV2 } from "../config/v2/librationConfig";
import { DEFAULT_APP_CONFIG } from "../config/appConfig";
import {
  eventPlaybackLiveLoop,
  eventPlaybackNavigatorForV2,
  eventPlaybackStructuralFingerprint,
  findFirstPlaybackEvent,
} from "./eventPlaybackRuntime";
import { startEventPlaybackSequence } from "../core/eventPlayback/eventPlaybackSequence";
import { advanceProductClock, createProductClock, type ProductClock } from "./productClock";
import {
  clockSpeed,
  EARLIEST_NAVIGABLE_MS,
  endNavigation,
  isClockPaused,
  seekClock,
  setClockPaused,
  setClockSpeed,
} from "./timeNavigation";

const REAL = Date.parse("2026-06-01T00:00:00.000Z");
const PAST = Date.parse("2015-03-04T05:06:07.000Z");
const START = "2024-01-01T00:00:00.000Z";

function setup(demoEnabled = false) {
  const v2 = appConfigToV2(DEFAULT_APP_CONFIG);
  v2.data.mode = "demo";
  v2.data.demoTime = { enabled: demoEnabled, startIsoUtc: START, speedMultiplier: 60 };
  const host = {
    v2: () => v2,
    data: () => v2.data,
    startDemoAt: vi.fn((iso: string) => {
      v2.data.demoTime.startIsoUtc = iso;
    }),
    onEventPlayback: vi.fn(),
  };
  const clock = createProductClock(REAL);
  const at = (realNowMs: number) => advanceProductClock(clock, realNowMs, host);
  at(REAL);
  return { v2, clock, at, data: v2.data, host };
}

describe("time navigation", () => {
  it("runs from the sought instant at real speed when it starts from live", () => {
    const { clock, at, data } = setup();
    seekClock(clock, data, PAST, REAL);
    expect(at(REAL)).toMatchObject({ nowMs: PAST, deltaMs: 0, simulated: true, liveEnough: false });
    expect(at(REAL + 1000)).toMatchObject({ nowMs: PAST + 1000, deltaMs: 1000 });
    expect(clockSpeed(clock, data)).toBe(1);
    expect(data.demoTime.startIsoUtc).toBe(START);
  });

  it("plays through an event and goes on at real speed from its end", () => {
    const { clock, at, data } = setup();
    const untilMs = PAST + 3_600_000;
    seekClock(clock, data, PAST, REAL, { speedMultiplier: 600, untilMs });
    expect(at(REAL + 5000).nowMs).toBe(PAST + 3_000_000);
    setClockPaused(clock, data, true, REAL + 5000);
    at(REAL + 5000);
    expect(at(REAL + 9000).nowMs).toBe(PAST + 3_000_000);
    setClockPaused(clock, data, false, REAL + 9000);
    at(REAL + 9000);
    // A long frame, as in a tab that was hidden, does not run past the end.
    expect(at(REAL + 60_000).nowMs).toBe(untilMs);
    expect(at(REAL + 61_000).nowMs).toBe(untilMs + 1000);
    expect(clockSpeed(clock, data)).toBe(1);
  });

  it("forgets where to end once the speed is changed by hand", () => {
    const { clock, at, data } = setup();
    seekClock(clock, data, PAST, REAL, { speedMultiplier: 600, untilMs: PAST + 60_000 });
    at(REAL);
    setClockSpeed(clock, data, 3600, REAL);
    at(REAL);
    expect(at(REAL + 1000).nowMs).toBe(PAST + 3_600_000);
  });

  it("holds while asked to and then goes on from where it was left", () => {
    const { clock, at, data } = setup();
    seekClock(clock, data, PAST, REAL, { paused: true });
    expect(at(REAL + 5000)).toMatchObject({ nowMs: PAST, demoPaused: true });
    seekClock(clock, data, PAST + 60_000, REAL + 6000);
    expect(at(REAL + 7000).nowMs).toBe(PAST + 60_000);
    seekClock(clock, data, PAST, REAL + 8000, { paused: false });
    expect(at(REAL + 9000)).toMatchObject({ nowMs: PAST + 1000, demoPaused: false });
  });

  it("changes speed and pauses without a jump, from live too", () => {
    const { clock, at, data } = setup();
    setClockSpeed(clock, data, 3600, REAL);
    expect(at(REAL + 1000).nowMs).toBe(REAL + 3_600_000);
    setClockSpeed(clock, data, 60, REAL + 1000);
    expect(at(REAL + 1000).nowMs).toBe(REAL + 3_600_000);
    expect(at(REAL + 2000).nowMs).toBe(REAL + 3_660_000);

    const other = setup();
    setClockPaused(other.clock, other.data, true, REAL + 10);
    expect(other.at(REAL + 5000)).toMatchObject({ nowMs: REAL + 10, demoPaused: true });
    setClockPaused(other.clock, other.data, false, REAL + 5000);
    other.at(REAL + 5000);
    expect(other.at(REAL + 6000).nowMs).toBe(REAL + 1010);
    expect(isClockPaused(other.clock)).toBe(false);
  });

  it("is live again once ended", () => {
    const { clock, at, data } = setup();
    seekClock(clock, data, PAST, REAL, { paused: true });
    at(REAL);
    endNavigation(clock);
    expect(at(REAL + 16)).toMatchObject({ nowMs: REAL + 16, demoPaused: false, liveEnough: true });
  });

  it("gives way to a change of the configured Demo time and to the Demo reset", () => {
    const { clock, at, v2 } = setup(true);
    seekClock(clock, v2.data, PAST, REAL);
    expect(at(REAL).nowMs).toBe(PAST);
    clock.pendingTransport = "reset";
    expect(at(REAL + 16).nowMs).toBe(Date.parse(START));

    seekClock(clock, v2.data, PAST, REAL);
    v2.data.demoTime = { ...v2.data.demoTime, startIsoUtc: "2020-01-01T00:00:00.000Z" };
    expect(at(REAL).nowMs).toBe(Date.parse("2020-01-01T00:00:00.000Z"));
    expect(clock.navigation).toBeNull();
  });

  it("stays inside the years the product covers", () => {
    const { clock, at, data } = setup();
    seekClock(clock, data, Date.UTC(1500, 0, 1), REAL, { paused: true });
    expect(at(REAL).nowMs).toBe(EARLIEST_NAVIGABLE_MS);
  });
});

describe("time navigation and event playback", () => {
  function playing() {
    const session = setup(true);
    const { v2, clock } = session;
    start(clock);
    return { ...session, start };
    function start(target: ProductClock): void {
      const first = findFirstPlaybackEvent(v2);
      const navigator = eventPlaybackNavigatorForV2(v2);
      if (!first || !navigator) throw new Error("the default playback range has no events");
      const started = startEventPlaybackSequence(
        first,
        eventPlaybackLiveLoop(v2),
        eventPlaybackStructuralFingerprint(v2),
        navigator,
      );
      v2.data.demoTime.startIsoUtc = started.jumpToIsoUtc!;
      target.eventPlayback = started.state;
    }
  }

  it("stops the sequence on a seek, and gives way when one is started again", () => {
    const { clock, at, data, start } = playing();
    at(REAL);
    expect(clock.eventPlayback.phase).toBe("playing");
    seekClock(clock, data, PAST, REAL);
    expect(at(REAL).nowMs).toBe(PAST);
    expect(clock.eventPlayback.phase).toBe("inactive");

    // The configured start is already this event's, so only the start itself says it was chosen.
    start(clock);
    expect(at(REAL + 16).nowMs).toBe(Date.parse(data.demoTime.startIsoUtc));
    expect(clock.eventPlayback.phase).toBe("playing");
  });

  it("changes the speed of a running sequence without stopping it", () => {
    const { clock, at, data } = playing();
    const startMs = at(REAL).nowMs;
    setClockSpeed(clock, data, 1, REAL);
    expect(at(REAL + 1000).nowMs).toBe(startMs + 60_000);
    expect(at(REAL + 2000).nowMs).toBe(startMs + 61_000);
    expect(clock.eventPlayback.phase).toBe("playing");
  });
});
