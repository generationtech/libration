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
 * The clouds in true colors at the time shown, now or in the past. The pictures of the moment are
 * kept for three months; before that there is one for each day. The present is read from the same
 * archive as any other time.
 */

import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import { createArchiveWorkerClient } from "./archiveWorker";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { TRUE_COLOR_CLOUDS_SOURCE_ID } from "./dynamicEquirectSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSource } from "./productTimeArchive";
import { createTrueColorCloudsLoader, type LoadTrueColorClouds } from "./trueColorCloudsImages";
import { CLOUD_DAY_MS, FIRST_DAILY_MS } from "./trueColorCloudsSources";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** NASA keeps the pictures of the moment for about three months. */
export const MOMENTS_KEPT_MS = 90 * CLOUD_DAY_MS;

/** How long one picture of the moment stands for, by speed: longer than it takes to arrive. */
const MOMENT_MS: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 1, lengthMs: 10 * MINUTE_MS },
  { upToSpeed: 60, lengthMs: 30 * MINUTE_MS },
  { upToSpeed: 600, lengthMs: HOUR_MS },
];
/** Above this speed a day passes sooner than its picture arrives. */
const FASTEST_DAYS = 21_600;

const DETAILED_PX = 4096;
const QUICK_PX = 2048;
/** In the present the next picture takes over from the last, so only other times need a quick one. */
const PRESENT_MS = HOUR_MS;
const DAY_KEY = "day:";

/** The worker holds what stays the same from one picture to the next, ten minutes later. */
const WORKER_IDLE_MS = 15 * MINUTE_MS;

export type TrueColorCloudsArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  load?: LoadTrueColorClouds;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

const startWorker = (): Worker =>
  new Worker(new URL("./trueColorClouds.worker.ts", import.meta.url), { type: "module" });

export function trueColorCloudsArchiveSource(
  deps: TrueColorCloudsArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const { fetchFn } = deps;
  const load: LoadTrueColorClouds =
    deps.load ??
    // A function cannot be sent to a worker, so a given one is used here.
    (fetchFn !== undefined || typeof Worker === "undefined"
      ? createTrueColorCloudsLoader(fetchFn !== undefined ? { fetchFn } : {})
      : createArchiveWorkerClient(startWorker, WORKER_IDLE_MS));
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));

  return {
    retain: 12,
    holdMs: 1.5 * HOUR_MS,
    minGapMs: 500,
    // The pictures are out within an hour. Until then older ones stand in for them.
    settleMs: HOUR_MS,
    refreshMs: 10 * MINUTE_MS,
    plan({ utcMs, speed }, wallMs) {
      const latestMs = wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS;
      if (utcMs < FIRST_DAILY_MS) return { none: "before" };
      if (utcMs > latestMs) return { none: "future" };
      const pace = Math.abs(speed);
      if (pace > FASTEST_DAYS) return { none: "fast" };
      const moment = MOMENT_MS.find(({ upToSpeed }) => pace <= upToSpeed);
      const ahead = pace > 1 ? 1 : 0;
      const quickFirst = pace <= 1 && wallMs - utcMs > PRESENT_MS;
      const slots =
        moment !== undefined && wallMs - utcMs < MOMENTS_KEPT_MS
          ? [
              ...(quickFirst ? regularSlots(utcMs, MOMENT_MS[1]!.lengthMs, 0) : []),
              ...regularSlots(utcMs, moment.lengthMs, ahead),
            ]
          : [
              ...regularSlots(utcMs, CLOUD_DAY_MS, ahead, DAY_KEY),
              ...(ahead === 0
                ? regularSlots(utcMs, CLOUD_DAY_MS, 0, `${DAY_KEY}detailed:`).map((slot) => ({
                    ...slot,
                    isDetailed: true as const,
                  }))
                : []),
            ];
      return { slots: slots.filter(({ fromMs }) => fromMs <= latestMs) };
    },
    async load(slot, signal) {
      const wallMs = nowMs();
      const dayOnly = slot.key.startsWith(DAY_KEY);
      const isDetailed = slot.isDetailed === true || slot.toMs - slot.fromMs === MOMENT_MS[0]!.lengthMs;
      const atMs = Math.min(wallMs, (slot.fromMs + slot.toMs) / 2);
      const clouds = await load(
        { atMs, wallMs, widthPx: isDetailed ? DETAILED_PX : QUICK_PX, dayOnly },
        signal,
      );
      if (clouds === null) return null;
      const { day, night, ...seen } = clouds;
      const times = seen.regions.map(({ takenAtMs }) => takenAtMs);
      return {
        sourceId: TRUE_COLOR_CLOUDS_SOURCE_ID,
        versionId: `true-color-clouds-${slot.key}-${wallMs}`,
        src: createObjectURL(day),
        ...(night !== null ? { nightSrc: createObjectURL(night) } : {}),
        validTimeMs: times.length > 0 ? Math.max(...times) : (seen.dailyDayMs ?? atMs),
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: day.type,
        origin: "archive",
        trueColorClouds: seen,
      };
    },
    discard({ src, nightSrc }) {
      revokeObjectURL(src);
      if (nightSrc !== undefined) revokeObjectURL(nightSrc);
    },
  };
}
