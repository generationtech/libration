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

/**
 * Decides which instant each frame shows: the wall clock, or Demo time driven by its transport
 * controls, by event playback, and by the timeline.
 */

import type { DataConfig } from "../config/appConfig";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import {
  eventPlaybackShouldDeactivate,
  inactiveEventPlaybackState,
  pauseEventPlaybackSequence,
  resumeEventPlaybackSequence,
  stepEventPlaybackSequence,
  stopEventPlaybackSequence,
  type EventPlaybackSequenceState,
} from "../core/eventPlayback/eventPlaybackSequence";
import { isProductTimeLiveEnough } from "../core/liveProductTimePolicy";
import {
  applyDemoPlaybackPause,
  applyDemoPlaybackReset,
  applyDemoPlaybackResume,
  computeEffectiveRenderTimeMs,
  createPausedDemoPlaybackState,
  isDemoTimeActive,
  resolvedDemoStartUnixMs,
  type DemoPlaybackState,
} from "./demoPlayback";
import {
  eventPlaybackLiveLoop,
  eventPlaybackNavigatorForV2,
  eventPlaybackStructuralFingerprint,
  type EventPlaybackListedEvent,
} from "./eventPlaybackRuntime";
import { expireNavigation, navigatedData, seekClock, type TimeNavigation } from "./timeNavigation";

export type EventPlaybackState = EventPlaybackSequenceState<EventPlaybackListedEvent>;

/** Runtime-only clock state. Not persisted, and not React state. */
export type ProductClock = {
  /** The instant shown by the latest frame. */
  productInstantMs: number;
  /** Whether that instant is close enough to now for live-only data. */
  liveEnough: boolean;
  demoPlayback: DemoPlaybackState | null;
  /** Set while the timeline, not the configured Demo time, decides what is shown. */
  navigation: TimeNavigation | null;
  /** A transport request from the UI, taken by the next frame. */
  pendingTransport: "pause" | "resume" | "reset" | null;
  eventPlayback: EventPlaybackState;
  demoActive: boolean;
  /** What the latest frame told the UI. */
  reportedPaused: boolean;
  /** Null when the next frame must not measure elapsed time. */
  lastFrameMs: number | null;
};

/**
 * `pausedDemo` starts the clock stopped at a Demo instant. Otherwise `data` says which time the
 * first frame will show, so that nothing live is asked for before it when that is another time.
 */
export function createProductClock(
  realNowMs: number,
  pausedDemo?: { startIsoUtc: string; speedMultiplier: number },
  data?: DataConfig,
): ProductClock {
  const demoStart =
    pausedDemo?.startIsoUtc ??
    (data && isDemoTimeActive(data) ? data.demoTime.startIsoUtc : undefined);
  const startMs = demoStart === undefined ? realNowMs : resolvedDemoStartUnixMs(demoStart);
  return {
    productInstantMs: startMs,
    liveEnough: isProductTimeLiveEnough(startMs, realNowMs),
    demoPlayback: pausedDemo
      ? createPausedDemoPlaybackState(
          pausedDemo.startIsoUtc,
          realNowMs,
          pausedDemo.speedMultiplier,
        )
      : null,
    navigation: null,
    pendingTransport: null,
    eventPlayback: inactiveEventPlaybackState<EventPlaybackListedEvent>(),
    demoActive: pausedDemo !== undefined,
    reportedPaused: pausedDemo !== undefined,
    lastFrameMs: null,
  };
}

export type ProductClockHost = {
  /** Read again after `startDemoAt`, which changes both documents. */
  v2: () => LibrationConfigV2;
  data: () => DataConfig;
  /** Commits a new Demo start, for event playback moving to its next event. */
  startDemoAt: (isoUtc: string) => void;
  onEventPlayback: (state: EventPlaybackState) => void;
};

export type ProductClockFrame = {
  realNowMs: number;
  nowMs: number;
  deltaMs: number;
  simulated: boolean;
  liveEnough: boolean;
  /** Set when the pause may have changed. */
  demoPaused?: boolean;
};

/** Advances the clock by one frame. */
export function advanceProductClock(
  clock: ProductClock,
  realNowMs: number,
  configuredHost: ProductClockHost,
): ProductClockFrame {
  if (clock.pendingTransport === "reset") {
    clock.navigation = null;
  }
  expireNavigation(clock, configuredHost.data());
  const host: ProductClockHost = {
    ...configuredHost,
    data: () => navigatedData(clock, configuredHost.data()),
    startDemoAt: (isoUtc) => {
      configuredHost.startDemoAt(isoUtc);
      expireNavigation(clock, configuredHost.data());
    },
  };
  const data = host.data();
  const demoActive = isDemoTimeActive(data);
  const demoChanged = demoActive !== clock.demoActive;
  const transport = clock.pendingTransport;
  clock.pendingTransport = null;

  if (demoActive && transport === "reset") {
    clock.demoPlayback = applyDemoPlaybackReset(realNowMs, data, clock.demoPlayback);
  } else if (demoActive && transport === "resume") {
    clock.demoPlayback = applyDemoPlaybackResume(realNowMs, data, clock.demoPlayback);
  }
  let effective = readDemoTime(clock, realNowMs, data);
  const untilMs = clock.navigation?.untilMs;
  if (untilMs !== undefined && effective.nowMs >= untilMs) {
    seekClock(clock, configuredHost.data(), untilMs, realNowMs, { speedMultiplier: 1 });
    effective = { ...effective, nowMs: untilMs };
  }
  if (demoActive && transport === "pause") {
    clock.demoPlayback = applyDemoPlaybackPause(effective.nowMs, clock.demoPlayback);
  }

  if (clock.eventPlayback.phase !== "inactive") {
    effective = advanceEventPlayback(clock, realNowMs, effective, transport, host);
    host.onEventPlayback(clock.eventPlayback);
  }
  if (clock.navigation) {
    clock.navigation.overPlayback = clock.eventPlayback.phase !== "inactive";
  }

  if (demoChanged) {
    clock.lastFrameMs = null;
    clock.demoActive = demoActive;
  }
  const nowMs = demoActive ? effective.nowMs : realNowMs;
  const deltaMs = clock.lastFrameMs === null ? 0 : Math.max(0, nowMs - clock.lastFrameMs);
  clock.lastFrameMs = nowMs;
  clock.productInstantMs = nowMs;
  clock.liveEnough = isProductTimeLiveEnough(nowMs, realNowMs);
  const demoPaused = demoActive && Boolean(clock.demoPlayback?.paused);
  const pauseReported = transport === null && !demoChanged && demoPaused === clock.reportedPaused;
  clock.reportedPaused = demoPaused;
  return {
    realNowMs,
    nowMs,
    deltaMs,
    simulated: effective.simulated,
    liveEnough: clock.liveEnough,
    ...(pauseReported ? {} : { demoPaused }),
  };
}

type EffectiveTime = { nowMs: number; simulated: boolean };

function readDemoTime(clock: ProductClock, realNowMs: number, data: DataConfig): EffectiveTime {
  const { nowMs, simulated, next } = computeEffectiveRenderTimeMs(
    realNowMs,
    data,
    clock.demoPlayback,
  );
  clock.demoPlayback = next;
  return { nowMs, simulated };
}

/** Steps the event sequence and returns the time to show, which moves when it jumps. */
function advanceEventPlayback(
  clock: ProductClock,
  realNowMs: number,
  effective: EffectiveTime,
  transport: ProductClock["pendingTransport"],
  host: ProductClockHost,
): EffectiveTime {
  const v2 = host.v2();
  const data = host.data();
  let state = clock.eventPlayback;
  if (
    eventPlaybackShouldDeactivate(
      state,
      isDemoTimeActive(data),
      data.demoTime.startIsoUtc,
      eventPlaybackStructuralFingerprint(v2),
    )
  ) {
    clock.eventPlayback = stopEventPlaybackSequence(state);
    return effective;
  }
  if (transport === "pause") {
    state = pauseEventPlaybackSequence(state);
  } else if (transport === "resume") {
    state = resumeEventPlaybackSequence(state);
  }
  const loop = eventPlaybackLiveLoop(v2);
  if (state.loop !== loop) {
    state = { ...state, loop };
  }
  const navigator = state.phase === "playing" ? eventPlaybackNavigatorForV2(v2) : null;
  if (navigator) {
    const step = stepEventPlaybackSequence(state, effective.nowMs, navigator);
    state = step.state;
    if (step.jumpToIsoUtc) {
      host.startDemoAt(step.jumpToIsoUtc);
      effective = readDemoTime(clock, realNowMs, host.data());
    }
    if (step.pause) {
      clock.demoPlayback = applyDemoPlaybackPause(effective.nowMs, clock.demoPlayback);
    }
  }
  clock.eventPlayback = state;
  return effective;
}
