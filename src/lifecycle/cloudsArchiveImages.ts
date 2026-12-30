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
 * Satellite cloud images of one past time, fetched and joined into one of the world. Joining takes
 * long enough to be seen, so this runs in a worker (`cloudsArchive.worker.ts`) where there is one.
 */

import {
  CLOUDS_PROBE_SIZE,
  GLOBAL_CLOUDS_IR_LIVE_ACCEPT_CONTENT_TYPES,
  buildCloudsSectorGetMapUrl,
  buildEumetsatCloudsUrl,
  composeCloudsSectors,
  isEumetsatCloudsSector,
  readCloudsSectorImage,
  runPool,
  searchTimesForSector,
  type CloudsImageSize,
  type CloudsSectorVersion,
} from "./globalCloudsIrAcquisition";
import {
  decodeCloudsPngRgba,
  opaquePixelRatio,
  validateCloudsPngBytes,
  type CloudsPngRgba,
} from "./cloudsPng";
import {
  CLOUDS_SECTOR_EUMET_RING,
  CLOUDS_SECTOR_IDS,
  type CloudsSectorId,
} from "./cloudsSectors";
import type { DynamicSnapshotRecord } from "./dynamicSnapshotTypes";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";

export type CloudsArchiveRequest = Readonly<{
  /** The images taken last before this instant are joined. */
  atMs: number;
  wallMs: number;
  size: CloudsImageSize;
}>;

export type CloudsArchiveImage = Readonly<{
  record: DynamicSnapshotRecord;
  payloadBytes: Uint8Array;
}>;

/** Null when the providers hold no image of that time; rejects when they could not be asked. */
export type LoadCloudsArchiveImage = (
  request: CloudsArchiveRequest,
  signal: AbortSignal,
) => Promise<CloudsArchiveImage | null>;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** NASA keeps about three months of the GOES and Himawari images. */
const GIBS_KEPT_MS = 100 * DAY_MS;
/** The newest images take a while to appear, so more times are tried. */
const RECENT_MS = 6 * HOUR_MS;
const EARLIER_TIMES_TRIED = 3;
const TIMEOUT_MS = 45_000;
const CONCURRENCY = 3;
/** One of the world serves three hours, so moving in smaller steps need not fetch it again. */
const KEPT_SECTORS = 6;
/** Without the image of the whole world, this many satellites still show most of it. */
const ENOUGH_REGIONS = 3;

/** EUMETSAT sends each image slowly, so it is asked for several strips at once. */
const STRIPS = 4;

/** Puts strips of equal width side by side, or null when any is missing. */
function joinStrips(strips: readonly (CloudsPngRgba | null)[]): CloudsPngRgba | null {
  const width = strips[0]?.width ?? 0;
  const height = strips[0]?.height ?? 0;
  const rowBytes = width * 4;
  const rgba = new Uint8Array(rowBytes * height * strips.length);
  for (const [i, strip] of strips.entries()) {
    if (strip === null || strip.width !== width || strip.height !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = strip.rgba.subarray(y * rowBytes, (y + 1) * rowBytes);
      rgba.set(row, (y * strips.length + i) * rowBytes);
    }
  }
  return { width: width * strips.length, height, rgba, opaqueRatio: opaquePixelRatio(rgba) };
}

export function createCloudsArchiveImageLoader(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn }> = {},
): LoadCloudsArchiveImage {
  const kept = new Map<string, CloudsSectorVersion>();

  const keep = (key: string, version: CloudsSectorVersion): void => {
    kept.delete(key);
    kept.set(key, version);
    for (const oldest of kept.keys()) {
      if (kept.size <= KEPT_SECTORS) break;
      kept.delete(oldest);
    }
  };

  /** The image's bytes, or null when the server answers that it has none. */
  const fetchImage = async (url: string, signal: AbortSignal): Promise<Uint8Array | null> => {
    const fetched = await fetchLiveHttpBytes({
      url,
      acceptContentTypes: GLOBAL_CLOUDS_IR_LIVE_ACCEPT_CONTENT_TYPES,
      timeoutMs: TIMEOUT_MS,
      signal,
      ...deps,
    });
    if (fetched.ok) return fetched.bytes;
    // A map server reports a time it does not hold in a document sent as a success.
    if (fetched.status === 200) return null;
    throw new Error(fetched.error);
  };

  const fetchInStrips = async (
    sectorId: CloudsSectorId,
    observationTimeMs: number,
    { width, height }: CloudsImageSize,
    signal: AbortSignal,
  ): Promise<CloudsPngRgba | null> => {
    const span = 360 / STRIPS;
    const strips = await Promise.all(
      Array.from({ length: STRIPS }, (_, i) => {
        const west = -180 + i * span;
        const size = { width: width / STRIPS, height };
        const url = buildEumetsatCloudsUrl(sectorId, observationTimeMs, size, [west, west + span]);
        return fetchImage(url, signal);
      }),
    );
    return joinStrips(strips.map((bytes) => bytes && decodeCloudsPngRgba(bytes)));
  };

  const loadSector = async (
    sectorId: CloudsSectorId,
    { atMs, wallMs, size }: CloudsArchiveRequest,
    signal: AbortSignal,
  ): Promise<CloudsSectorVersion | null> => {
    const times = searchTimesForSector(sectorId, atMs, null);
    const tried = wallMs - atMs < RECENT_MS ? times : times.slice(0, EARLIER_TIMES_TRIED);
    for (const observationTimeMs of tried) {
      const key = `${sectorId}:${observationTimeMs}:${size.width}`;
      const known = kept.get(key);
      if (known !== undefined) {
        keep(key, known);
        return known;
      }
      let image: CloudsPngRgba | null;
      if (isEumetsatCloudsSector(sectorId)) {
        image = await fetchInStrips(sectorId, observationTimeMs, size, signal);
      } else {
        const urlAt = (at: CloudsImageSize) =>
          buildCloudsSectorGetMapUrl(sectorId, observationTimeMs, at);
        // NASA answers for a time it does not hold with an empty image, cheap to ask for small.
        const probe = await fetchImage(urlAt(CLOUDS_PROBE_SIZE), signal);
        if (probe === null || !validateCloudsPngBytes(probe, { minCoverageRatio: 0.02 }).ok) {
          continue;
        }
        const bytes = await fetchImage(urlAt(size), signal);
        image = bytes && decodeCloudsPngRgba(bytes);
      }
      const taken = { observationTimeMs, acquiredAtMs: wallMs };
      const version = readCloudsSectorImage(sectorId, image, taken, size);
      if ("error" in version) continue;
      keep(key, version);
      return version;
    }
    return null;
  };

  return async (request, signal) => {
    const found = new Map<CloudsSectorId, CloudsSectorVersion>();
    const failed = new Map<CloudsSectorId, unknown>();
    // Meteosat alone over the image of the world would show its edge, hours apart as they can be.
    const asked =
      request.wallMs - request.atMs < GIBS_KEPT_MS ? CLOUDS_SECTOR_IDS : [CLOUDS_SECTOR_EUMET_RING];
    await runPool(asked, CONCURRENCY, async (sectorId) => {
      try {
        const version = await loadSector(sectorId, request, signal);
        if (version !== null) found.set(sectorId, version);
      } catch (error) {
        failed.set(sectorId, error);
      }
    });
    signal.throwIfAborted();
    const wholeWorldFailed = failed.has(CLOUDS_SECTOR_EUMET_RING) && found.size < ENOUGH_REGIONS;
    if (wholeWorldFailed || (found.size === 0 && failed.size > 0)) {
      throw [...failed.values()][0];
    }
    if (found.size === 0) return null;
    const inOrder = new Map(
      CLOUDS_SECTOR_IDS.flatMap((id) => {
        const version = found.get(id);
        return version === undefined ? [] : [[id, version] as const];
      }),
    );
    const composed = composeCloudsSectors(inOrder, request.atMs);
    if (!composed.ok) throw new Error(composed.error);
    const { record, payloadBytes } = composed.entry;
    if (payloadBytes === undefined) throw new Error("no image bytes");
    return { record, payloadBytes };
  };
}
