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
 * Moving the clock by hand: scrubbing, playing, and changing speed from the timeline. Navigation is
 * runtime state laid over the configured Demo time. It is never saved, and a reload is live again.
 */

import type { DataConfig } from "../config/appConfig";
import { isDemoTimeActive } from "./demoPlayback";
import type { ProductClock } from "./productClock";

export const EARLIEST_NAVIGABLE_MS = Date.UTC(1900, 0, 1);
export const LATEST_NAVIGABLE_MS = Date.UTC(2100, 11, 31);

export type TimeNavigation = {
  startIsoUtc: string;
  speedMultiplier: number;
  /** The configured Demo time this was laid over. Navigation ends when that changes. */
  configuredDemo: string;
  /** Whether event playback was running at the latest frame. Starting it ends navigation. */
  overPlayback: boolean;
  /** Where playing through an event ends, and the clock goes on at real speed. */
  untilMs?: number;
};

function configuredDemoKey({ mode, demoTime }: DataConfig): string {
  return [mode, demoTime.enabled, demoTime.startIsoUtc, demoTime.speedMultiplier].join("|");
}

/** Drops navigation that a later change to the configured Demo time or event playback replaces. */
export function expireNavigation(clock: ProductClock, configured: DataConfig): void {
  const { navigation } = clock;
  if (navigation === null) {
    return;
  }
  const playbackStarted = clock.eventPlayback.phase !== "inactive" && !navigation.overPlayback;
  if (playbackStarted || navigation.configuredDemo !== configuredDemoKey(configured)) {
    clock.navigation = null;
  }
}

/** The configured data settings, with Demo time replaced while the clock is being navigated. */
export function navigatedData(clock: ProductClock, configured: DataConfig): DataConfig {
  const { navigation } = clock;
  return navigation === null
    ? configured
    : {
        ...configured,
        mode: "demo",
        demoTime: {
          enabled: true,
          startIsoUtc: navigation.startIsoUtc,
          speedMultiplier: navigation.speedMultiplier,
        },
      };
}

function clampNavigable(utcMs: number): number {
  return Math.min(LATEST_NAVIGABLE_MS, Math.max(EARLIEST_NAVIGABLE_MS, Math.round(utcMs)));
}

/** Playback speed in effect: 1 while live. */
export function clockSpeed(clock: ProductClock, configured: DataConfig): number {
  const data = navigatedData(clock, configured);
  return isDemoTimeActive(data) ? data.demoTime.speedMultiplier : 1;
}

export function isClockPaused(clock: ProductClock): boolean {
  return Boolean(clock.demoPlayback?.paused);
}

/** Shows `utcMs` from the next frame on, keeping the speed and the pause where neither is given. */
export function seekClock(
  clock: ProductClock,
  configured: DataConfig,
  utcMs: number,
  realNowMs: number,
  {
    paused = isClockPaused(clock),
    speedMultiplier = clockSpeed(clock, configured),
    untilMs,
  }: { paused?: boolean; speedMultiplier?: number; untilMs?: number } = {},
): void {
  const targetMs = clampNavigable(utcMs);
  const startIsoUtc = new Date(targetMs).toISOString();
  clock.navigation = {
    startIsoUtc,
    speedMultiplier,
    configuredDemo: configuredDemoKey(configured),
    overPlayback: clock.eventPlayback.phase !== "inactive",
    ...(untilMs === undefined ? {} : { untilMs }),
  };
  clock.demoPlayback = {
    session: {
      realAnchorMs: realNowMs,
      demoAnchorMs: targetMs,
      lastSpeed: speedMultiplier,
      lastStartIsoUtc: startIsoUtc,
    },
    paused,
    pausedDemoNowMs: paused ? targetMs : null,
  };
  clock.pendingTransport = null;
  clock.lastFrameMs = null;
}

/** Changes the speed without moving the shown instant. */
export function setClockSpeed(
  clock: ProductClock,
  configured: DataConfig,
  speedMultiplier: number,
  realNowMs: number,
): void {
  const data = navigatedData(clock, configured);
  if (!isDemoTimeActive(data)) {
    seekClock(clock, configured, realNowMs, realNowMs, { speedMultiplier });
    return;
  }
  clock.navigation = {
    startIsoUtc: data.demoTime.startIsoUtc,
    speedMultiplier,
    configuredDemo: configuredDemoKey(configured),
    overPlayback: clock.eventPlayback.phase !== "inactive",
  };
}

export function setClockPaused(
  clock: ProductClock,
  configured: DataConfig,
  paused: boolean,
  realNowMs: number,
): void {
  if (isDemoTimeActive(navigatedData(clock, configured))) {
    clock.pendingTransport = paused ? "pause" : "resume";
  } else if (paused) {
    seekClock(clock, configured, realNowMs, realNowMs, { paused: true });
  }
}

/** Returns to live. The caller also turns off a configured Demo time. */
export function endNavigation(clock: ProductClock): void {
  clock.navigation = null;
  clock.demoPlayback = null;
  clock.pendingTransport = null;
}
