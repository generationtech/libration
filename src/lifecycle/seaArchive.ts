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
 * The sea at the time shown, now or in the past. NASA's newest daily map is a day or two old, so
 * the present is read from the same archive as any other time.
 */

import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import type { SeaKind } from "../core/seaInColor";
import { createArchiveWorkerClient, type LoadInWorker } from "./archiveWorker";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { SEA_SOURCE_IDS } from "./dynamicEquirectSourceCatalog";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";
import {
  SEA_DAY_MS,
  SEA_RECORDS,
  createSeaMapLoader,
  paintSeaMap,
  type LoadSeaMap,
  type PaintSeaRequest,
  type PaintedSea,
} from "./seaArchiveImages";

const HOUR_MS = 3_600_000;

/** How long one map stands for, by speed: always longer than it takes to arrive. */
const LENGTHS: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 21_600, lengthMs: SEA_DAY_MS },
  { upToSpeed: 86_400, lengthMs: 4 * SEA_DAY_MS },
  { upToSpeed: 604_800, lengthMs: 28 * SEA_DAY_MS },
];

export type SeaArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  loadMap?: LoadSeaMap;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

/** One worker for all three kinds. */
const paintInWorker: LoadInWorker<PaintSeaRequest, PaintedSea> = createArchiveWorkerClient(
  () => new Worker(new URL("./sea.worker.ts", import.meta.url), { type: "module" }),
);

export function seaArchiveSource(
  kind: SeaKind,
  deps: SeaArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const { fetchFn } = deps;
  const loadMap: LoadSeaMap =
    deps.loadMap ??
    createSeaMapLoader(
      // A function cannot be sent to a worker, so a given one is used here.
      fetchFn !== undefined || typeof Worker === "undefined"
        ? (request, signal) => paintSeaMap(request, signal, fetchFn)
        : paintInWorker,
      fetchFn,
    );
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));
  const { fromMs, detailedFromMs } = SEA_RECORDS[kind];

  return {
    retain: 12,
    // The sea changes little in two weeks.
    holdMs: 14 * SEA_DAY_MS,
    minGapMs: 500,
    // A map is out within two days. Until then an older one stands in for it.
    settleMs: 4 * SEA_DAY_MS,
    refreshMs: HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < fromMs) return { none: "before" };
      if (utcMs > wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) return { none: "future" };
      const pace = Math.abs(speed);
      const length = LENGTHS.find(({ upToSpeed }) => pace <= upToSpeed);
      if (length === undefined) return { none: "fast" };
      const slots: ArchiveSlot[] = regularSlots(utcMs, length.lengthMs, pace > 1 ? 1 : 0);
      if (pace <= 1 && utcMs >= detailedFromMs) {
        slots.push(
          ...regularSlots(utcMs, SEA_DAY_MS, 0, "detailed").map((slot) => ({
            ...slot,
            isDetailed: true as const,
          })),
        );
      }
      const latestMs = wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS;
      return { slots: slots.filter((slot) => slot.fromMs <= latestMs) };
    },
    async load(slot, signal) {
      const wallMs = nowMs();
      const request = {
        kind,
        atMs: Math.min(wallMs, Math.max(fromMs, (slot.fromMs + slot.toMs) / 2)),
        wallMs,
      };
      const map =
        (slot.isDetailed ? await loadMap({ ...request, detailed: true }, signal) : null) ??
        (await loadMap({ ...request, detailed: false }, signal));
      if (map === null) return null;
      const bytes = map.png as Uint8Array<ArrayBuffer>;
      return {
        sourceId: SEA_SOURCE_IDS[kind],
        versionId: `${kind}-${slot.key}-${map.dayMs}`,
        src: createObjectURL(new Blob([bytes], { type: "image/png" })),
        validTimeMs: map.dayMs,
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: "image/png",
        origin: "archive",
        seaGrid: map.grid,
      };
    },
    discard: ({ src }) => revokeObjectURL(src),
  };
}
