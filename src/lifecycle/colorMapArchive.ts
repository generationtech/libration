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
 * The maps of the sea and of dry land at the time shown, now or in the past. The newest are a day
 * or more old, or a forecast, so the present is read from the same archive as any other time.
 */

import type { ColorMapKind } from "../core/colorMaps";
import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import { createArchiveWorkerClient, type LoadInWorker } from "./archiveWorker";
import { COLOR_MAP_RECORDS, createColorMapLoader, paintColorMap } from "./colorMapImages";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { COLOR_MAP_SOURCE_IDS } from "./dynamicEquirectSourceCatalog";
import { FIRE_DANGER_AHEAD_MS } from "./landRiskArchiveImages";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";
import { MAP_DAY_MS, type LoadColorMap, type PaintMapRequest, type PaintedMap } from "./worldPicture";

const HOUR_MS = 3_600_000;

/** How long one map stands for, by speed: always longer than it takes to arrive. */
const LENGTHS: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 21_600, lengthMs: MAP_DAY_MS },
  { upToSpeed: 86_400, lengthMs: 4 * MAP_DAY_MS },
  { upToSpeed: 604_800, lengthMs: 28 * MAP_DAY_MS },
];

export type ColorMapArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  loadMap?: LoadColorMap;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

/** One worker for all kinds. */
const paintInWorker: LoadInWorker<PaintMapRequest, PaintedMap> = createArchiveWorkerClient(
  () => new Worker(new URL("./colorMap.worker.ts", import.meta.url), { type: "module" }),
);

export function colorMapArchiveSource(
  kind: ColorMapKind,
  deps: ColorMapArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const { fetchFn } = deps;
  const loadMap: LoadColorMap =
    deps.loadMap ??
    createColorMapLoader(
      kind,
      // A function cannot be sent to a worker, so a given one is used here.
      fetchFn !== undefined || typeof Worker === "undefined"
        ? (request, signal) => paintColorMap(request, signal, fetchFn)
        : paintInWorker,
      fetchFn,
    );
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));
  const { fromMs, detailedFromMs } = COLOR_MAP_RECORDS[kind];
  const aheadMs = kind === "fireDanger" ? FIRE_DANGER_AHEAD_MS : 0;

  return {
    retain: 12,
    // All of it changes slowly enough for a map two weeks off to do until the right one is there.
    holdMs: 14 * MAP_DAY_MS,
    minGapMs: 500,
    // Until a map is out, an older one stands in for it: for days at sea, for weeks of drought.
    settleMs: kind === "drought" ? 90 * MAP_DAY_MS : 4 * MAP_DAY_MS,
    refreshMs: HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      const latestMs = wallMs + Math.max(aheadMs, LIVE_PRODUCT_TIME_TOLERANCE_MS);
      if (utcMs < fromMs) return { none: "before" };
      if (utcMs > latestMs) return { none: "future" };
      const pace = Math.abs(speed);
      const length = LENGTHS.find(({ upToSpeed }) => pace <= upToSpeed);
      if (length === undefined) return { none: "fast" };
      const slots: ArchiveSlot[] = regularSlots(utcMs, length.lengthMs, pace > 1 ? 1 : 0);
      if (pace <= 1 && utcMs >= detailedFromMs) {
        slots.push(
          ...regularSlots(utcMs, MAP_DAY_MS, 0, "detailed").map((slot) => ({
            ...slot,
            isDetailed: true as const,
          })),
        );
      }
      return { slots: slots.filter((slot) => slot.fromMs <= latestMs) };
    },
    async load(slot, signal) {
      const wallMs = nowMs();
      const request = {
        kind,
        atMs: Math.min(wallMs + aheadMs, Math.max(fromMs, (slot.fromMs + slot.toMs) / 2)),
        wallMs,
      };
      const map =
        (slot.isDetailed ? await loadMap({ ...request, detailed: true }, signal) : null) ??
        (await loadMap({ ...request, detailed: false }, signal));
      if (map === null) return null;
      const bytes = map.png as Uint8Array<ArrayBuffer>;
      return {
        sourceId: COLOR_MAP_SOURCE_IDS[kind],
        versionId: `${kind}-${slot.key}-${map.dayMs}`,
        src: createObjectURL(new Blob([bytes], { type: "image/png" })),
        validTimeMs: map.dayMs,
        acquiredAtMs: wallMs,
        freshness: "ready",
        contentType: "image/png",
        origin: "archive",
        colorMapGrid: map.grid,
      };
    },
    discard: ({ src }) => revokeObjectURL(src),
  };
}
