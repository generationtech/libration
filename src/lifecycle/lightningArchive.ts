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
 * Lightning at the time shown, now or in the past. The present is read from the same archive as any other
 * time.
 */

import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import { createArchiveWorkerClient } from "./archiveWorker";
import {
  FIRST_LIGHTNING_MS,
  createLightningLoader,
  type LoadLightning,
  type SeenLightning,
} from "./lightningImages";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSource } from "./productTimeArchive";

export const LIGHTNING_SOURCE_ID = "eumetsat.noaa.lightning";

const MINUTE_MS = 60_000;

/**
 * How long what is read at once stands for, and how far apart its pictures are, by speed. One reading takes
 * some three seconds, and the next one starts after it.
 */
const SLOTS: readonly Readonly<{ upToSpeed: number; lengthMs: number; stepMs: number }>[] = [
  { upToSpeed: 60, lengthMs: 5 * MINUTE_MS, stepMs: 5 * MINUTE_MS },
  { upToSpeed: 600, lengthMs: 60 * MINUTE_MS, stepMs: 15 * MINUTE_MS },
  { upToSpeed: 3_600, lengthMs: 240 * MINUTE_MS, stepMs: 30 * MINUTE_MS },
];

/** The worker holds the pictures that are wanted again five minutes later. */
const WORKER_IDLE_MS = 15 * MINUTE_MS;

export type LightningView = SeenLightning & Readonly<{ origin: "archive" | "fixture" }>;

const startWorker = (): Worker =>
  new Worker(new URL("./lightning.worker.ts", import.meta.url), { type: "module" });

export function lightningArchiveSource(
  deps: Readonly<{
    nowMs?: () => number;
    fetchFn?: LiveHttpFetchFn;
    load?: LoadLightning;
  }> = {},
): ArchiveSource<LightningView> {
  const { fetchFn, nowMs = Date.now } = deps;
  const load =
    deps.load ??
    // A function cannot be sent to a worker, so a given one is used here.
    (fetchFn !== undefined || typeof Worker === "undefined"
      ? createLightningLoader(fetchFn !== undefined ? { fetchFn } : {})
      : createArchiveWorkerClient(startWorker, WORKER_IDLE_MS));
  return {
    retain: 24,
    holdMs: 60 * MINUTE_MS,
    minGapMs: 500,
    // Pictures are out within half an hour. Until then older ones stand in for them.
    settleMs: 30 * MINUTE_MS,
    refreshMs: 5 * MINUTE_MS,
    plan({ utcMs, speed }, wallMs) {
      const latestMs = wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS;
      if (utcMs < FIRST_LIGHTNING_MS) return { none: "before" };
      if (utcMs > latestMs) return { none: "future" };
      const pace = Math.abs(speed);
      const at = SLOTS.find(({ upToSpeed }) => pace <= upToSpeed);
      if (at === undefined) return { none: "fast" };
      const slots = regularSlots(utcMs, at.lengthMs, pace > 1 ? 1 : 0);
      return { slots: slots.filter(({ fromMs }) => fromMs <= latestMs) };
    },
    async load({ fromMs, toMs }, signal) {
      const lengthMs = toMs - fromMs;
      const { stepMs } = SLOTS.find((slot) => slot.lengthMs === lengthMs) ?? SLOTS[0]!;
      // The last picture that is no later than the middle of what it stands for.
      const atMs = fromMs + Math.floor(lengthMs / 2 / stepMs) * stepMs;
      const seen = await load({ atMs, wallMs: nowMs(), stepMs }, signal);
      return seen && { ...seen, origin: "archive" };
    },
  };
}
