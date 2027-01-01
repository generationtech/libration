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
 * Fires seen in the day before the time shown, now or in the past. The files are cut by days in universal
 * time, so each view holds the day shown and the one before it.
 */

import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import type { FireSightings } from "../core/wildfires";
import { createArchiveWorkerClient } from "./archiveWorker";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSource } from "./productTimeArchive";
import {
  FIRE_DAY_SETTLES_MS,
  FIRST_FIRE_DAY_MS,
  keepWildfireDays,
  readWildfireDay,
  type LoadWildfireDay,
} from "./wildfireDays";

export const WILDFIRES_SOURCE_ID = "nasa.gibs.wildfires";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** A day's large files take a few seconds to arrive, and its small ones about one. */
const FULL_UP_TO_SPEED = 3_600;
const QUICK_UP_TO_SPEED = 21_600;
const QUICK_KEY = "quick-";

export type WildfiresView = Readonly<{
  days: readonly FireSightings[];
  origin: "archive" | "fixture";
}>;

const startWorker = (): Worker =>
  new Worker(new URL("./wildfires.worker.ts", import.meta.url), { type: "module" });

export function wildfireArchiveSource(
  deps: Readonly<{
    nowMs?: () => number;
    fetchFn?: LiveHttpFetchFn;
    loadDay?: LoadWildfireDay;
  }> = {},
): ArchiveSource<WildfiresView> {
  const { fetchFn, nowMs = Date.now } = deps;
  const loadDay = keepWildfireDays(
    deps.loadDay ??
      // A function cannot be sent to a worker, so a given one is used here.
      (fetchFn !== undefined || typeof Worker === "undefined"
        ? (request, signal) => readWildfireDay(request, signal, fetchFn)
        : createArchiveWorkerClient(startWorker)),
    nowMs,
  );
  return {
    retain: 4,
    holdMs: 12 * HOUR_MS,
    minGapMs: 500,
    settleMs: FIRE_DAY_SETTLES_MS,
    // Each satellite goes around in 100 minutes, and the files are megabytes.
    refreshMs: HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_FIRE_DAY_MS) return { none: "before" };
      if (utcMs > wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) return { none: "future" };
      const pace = Math.abs(speed);
      if (pace > QUICK_UP_TO_SPEED) return { none: "fast" };
      const isQuick = pace > FULL_UP_TO_SPEED;
      const slots = regularSlots(utcMs, DAY_MS, pace > 1 ? 1 : 0, isQuick ? QUICK_KEY : "");
      return {
        slots: slots.filter(({ fromMs }) => fromMs <= wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS),
      };
    },
    async load({ key, fromMs }, signal) {
      const quick = key.startsWith(QUICK_KEY);
      const days = await Promise.all(
        [fromMs - DAY_MS, fromMs].map((dayMs) => loadDay({ dayMs, quick }, signal)),
      );
      const known = days.filter((day) => day !== null);
      return known.length === 0 ? null : { days: known, origin: "archive" };
    },
  };
}
