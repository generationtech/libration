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

/** The clouds at other times, from the satellite images their providers keep. */

import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import {
  createCloudsArchiveImageLoader,
  type LoadCloudsArchiveImage,
} from "./cloudsArchiveImages";
import { createCloudsArchiveWorkerClient } from "./cloudsArchiveWorkerClient";
import { CLOUDS_EUMET_HEIGHT_PX, CLOUDS_EUMET_WIDTH_PX } from "./cloudsEumetWms";
import { GLOBAL_CLOUDS_IR_SOURCE_ID } from "./dynamicEquirectSourceCatalog";
import { regularSlots, type ArchiveSource } from "./productTimeArchive";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** The first image of the whole world EUMETSAT holds. */
const FIRST_IMAGE_MS = Date.UTC(2021, 5, 6, 15);

/** Shown while time stands still or runs at its own pace. */
const DETAILED_MS = 10 * MINUTE_MS;
/**
 * How long one image stands for, by speed. A half-size one takes a few seconds to arrive, so each
 * is on screen for longer than that. The first also comes ahead of the detailed one.
 */
const QUICK: readonly Readonly<{ upToSpeed: number; lengthMs: number }>[] = [
  { upToSpeed: 60, lengthMs: 30 * MINUTE_MS },
  { upToSpeed: 600, lengthMs: 3 * HOUR_MS },
  { upToSpeed: 3_600, lengthMs: 6 * HOUR_MS },
];

export type CloudsArchiveDeps = Readonly<{
  nowMs?: () => number;
  fetchFn?: LiveHttpFetchFn;
  loadImage?: LoadCloudsArchiveImage;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
}>;

export function cloudsArchiveSource(
  deps: CloudsArchiveDeps = {},
): ArchiveSource<PreparedEquirectRasterView> {
  const nowMs = deps.nowMs ?? Date.now;
  const loadImage =
    deps.loadImage ??
    // A function cannot be sent to a worker, so a given one is used here.
    (deps.fetchFn !== undefined || typeof Worker === "undefined"
      ? createCloudsArchiveImageLoader(deps.fetchFn !== undefined ? { fetchFn: deps.fetchFn } : {})
      : createCloudsArchiveWorkerClient());
  const createObjectURL = deps.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));

  return {
    retain: 24,
    // Clouds a few hours out are a better stand-in than none while the right ones arrive.
    holdMs: 6 * HOUR_MS,
    minGapMs: 500,
    // The image of the whole world comes every three hours, and some time after it was taken.
    settleMs: 5 * HOUR_MS,
    refreshMs: 10 * MINUTE_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_IMAGE_MS) return { none: "before" };
      if (utcMs > wallMs) return { none: "future" };
      const pace = Math.abs(speed);
      const quick = QUICK.find(({ upToSpeed }) => pace <= upToSpeed);
      if (quick === undefined) return { none: "fast" };
      const slots =
        pace > 1
          ? regularSlots(utcMs, quick.lengthMs, 1)
          : [quick.lengthMs, DETAILED_MS].flatMap((lengthMs) => regularSlots(utcMs, lengthMs, 0));
      return { slots: slots.filter(({ fromMs }) => fromMs <= wallMs) };
    },
    async load(slot, signal) {
      const scale = slot.toMs - slot.fromMs === DETAILED_MS ? 1 : 0.5;
      const wallMs = nowMs();
      const middleMs = (slot.fromMs + slot.toMs) / 2;
      const image = await loadImage(
        {
          atMs: Math.min(wallMs, Math.max(FIRST_IMAGE_MS, middleMs)),
          wallMs,
          size: { width: CLOUDS_EUMET_WIDTH_PX * scale, height: CLOUDS_EUMET_HEIGHT_PX * scale },
        },
        signal,
      );
      if (image === null) return null;
      const { meta, body } = image.record;
      if (body.kind !== "equirectRaster") throw new Error("expected an image of the world");
      const bytes = image.payloadBytes as Uint8Array<ArrayBuffer>;
      return {
        sourceId: GLOBAL_CLOUDS_IR_SOURCE_ID,
        versionId: `clouds-archive-${slot.key}-${meta.versionId}`,
        src: createObjectURL(new Blob([bytes], { type: body.contentType })),
        validTimeMs: meta.validTimeMs,
        acquiredAtMs: meta.acquiredAtMs,
        ...(meta.attribution !== undefined ? { attribution: meta.attribution } : {}),
        ...(meta.licenseNote !== undefined ? { licenseNote: meta.licenseNote } : {}),
        freshness: "ready",
        contentType: body.contentType,
        origin: "archive",
        ...(body.coverageKind !== undefined ? { coverageKind: body.coverageKind } : {}),
        ...(body.coverageNote !== undefined ? { coverageNote: body.coverageNote } : {}),
        ...(body.cloudProviderKind !== undefined
          ? { cloudProviderKind: body.cloudProviderKind }
          : {}),
        ...(body.cloudComposite !== undefined ? { cloudComposite: body.cloudComposite } : {}),
        cloudHighlightApplied: true,
      };
    },
    discard: ({ src }) => revokeObjectURL(src),
  };
}
