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
 * Rain and snow at the time shown, now or in the past. NASA's newest image is hours old, so the
 * present is read from the same archive as any other time.
 */

import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import { createArchiveWorkerClient } from "./archiveWorker";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { PRECIPITATION_SOURCE_ID } from "./dynamicEquirectSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import {
  PRECIPITATION_IMAGE_MS,
  createPrecipitationImageLoader,
  paintPrecipitationImage,
  type LoadPrecipitationImage,
} from "./precipitationArchiveImages";
import { regularSlots, type ArchiveSource } from "./productTimeArchive";

const HOUR_MS = 3_600_000;
const FIRST_IMAGE_MS = Date.UTC(1998, 0, 1);

/** How long one quick image stands for, by speed: always longer than it takes to arrive. */
const QUICK: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 600, lengthMs: HOUR_MS },
  { upToSpeed: 3_600, lengthMs: 3 * HOUR_MS },
];

export type PrecipitationArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  loadImage?: LoadPrecipitationImage;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

const startWorker = (): Worker =>
  new Worker(new URL("./precipitation.worker.ts", import.meta.url), { type: "module" });

export function precipitationArchiveSource(
  deps: PrecipitationArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const { fetchFn } = deps;
  const loadImage: LoadPrecipitationImage =
    deps.loadImage ??
    createPrecipitationImageLoader(
      // A function cannot be sent to a worker, so a given one is used here.
      fetchFn !== undefined || typeof Worker === "undefined"
        ? (request, signal) => paintPrecipitationImage(request, signal, fetchFn)
        : createArchiveWorkerClient(startWorker),
      fetchFn,
    );
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));

  return {
    retain: 24,
    holdMs: 1.5 * HOUR_MS,
    minGapMs: 500,
    // An image is out within eight hours. Until then an older one stands in for it.
    settleMs: 8 * HOUR_MS,
    refreshMs: 10 * 60_000,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_IMAGE_MS) return { none: "before" };
      if (utcMs > wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) return { none: "future" };
      const pace = Math.abs(speed);
      const quick = QUICK.find(({ upToSpeed }) => pace <= upToSpeed);
      if (quick === undefined) return { none: "fast" };
      const slots =
        pace > 1
          ? regularSlots(utcMs, quick.lengthMs, 1)
          : [quick.lengthMs, PRECIPITATION_IMAGE_MS].flatMap((lengthMs) =>
              regularSlots(utcMs, lengthMs, 0),
            );
      return { slots: slots.filter(({ fromMs }) => fromMs <= wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) };
    },
    async load(slot, signal) {
      const wallMs = nowMs();
      const image = await loadImage(
        {
          atMs: Math.min(wallMs, (slot.fromMs + slot.toMs) / 2),
          wallMs,
          detailed: slot.toMs - slot.fromMs === PRECIPITATION_IMAGE_MS,
        },
        signal,
      );
      if (image === null) return null;
      const bytes = image.png as Uint8Array<ArrayBuffer>;
      return {
        sourceId: PRECIPITATION_SOURCE_ID,
        versionId: `precipitation-${slot.key}-${image.takenAtMs}`,
        src: createObjectURL(new Blob([bytes], { type: "image/png" })),
        validTimeMs: image.takenAtMs,
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: "image/png",
        origin: "archive",
      };
    },
    discard: ({ src }) => revokeObjectURL(src),
  };
}
