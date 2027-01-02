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
 * Fetches what each satellite saw and has it joined. All of it takes a second or two of work, so it
 * runs in a worker (`trueColorClouds.worker.ts`) where there is one.
 */

import { browserImageCodec, type ImageCodec } from "./imageCodec";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { RgbaImage } from "./precipitationImage";
import {
  CLOUD_REGIONS,
  CLOUD_REGION_IDS,
  JOINT_HALF_DEG,
  SEEN_LATITUDE_DEG,
  clearWhatIsBlack,
  daylightIn,
  joinClouds,
  type CloudRegionId,
  type PlacedPicture,
  type RegionPictures,
} from "./trueColorCloudsMosaic";
import {
  JMA_TILE_PX,
  cloudPictureUrl,
  cloudSourcesFor,
  cloudTimesUrl,
  dailyDayFor,
  dailyLayersFor,
  gibsPictureUrl,
  jmaTileUrl,
  newestTimeIn,
  type CloudPictureSource,
} from "./trueColorCloudsSources";

const TIMEOUT_MS = 45_000;
/** The newest pictures are half an hour old. Much older ones are of other weather. */
const FARTHEST_BEHIND_MS = 2 * 3_600_000;
const AT_ONCE = 10;
const KEPT_BYTES = 24_000_000;

const PICTURE_TYPES = ["image/jpeg", "image/png"];
/** With these, a service says in words that it has no picture. */
const WORDS = ["text/xml", "application/xml", "application/vnd.ogc.se_xml"];
const LIST_TYPES = ["text/xml", "application/xml", "application/json"];

export type TrueColorCloudsRequest = Readonly<{
  atMs: number;
  wallMs: number;
  /** Of the whole world: 4096, or 2048 for a quick one. Both fit the tiles of Japan. */
  widthPx: number;
  /** Only the picture of the whole day, without the satellites that see the clouds move. */
  dayOnly: boolean;
}>;

export type SeenRegion = Readonly<{ region: CloudRegionId; takenAtMs: number }>;

export type TrueColorClouds = Readonly<{
  day: Blob;
  /** Null when the picture is of a whole day. */
  night: Blob | null;
  regions: readonly SeenRegion[];
  /** The day of the picture that fills what the others do not see; null without one. */
  dailyDayMs: number | null;
  /** Some of it could not be read, though it may be there. */
  partly: boolean;
}>;

/** Null when there is nothing for that time; rejects when nothing could be read. */
export type LoadTrueColorClouds = (
  request: TrueColorCloudsRequest,
  signal: AbortSignal,
) => Promise<TrueColorClouds | null>;

/** Runs no more than `limit` tasks at a time. */
function limited(limit: number): <T>(task: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (task) => {
    if (running >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    else running++;
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}

const isBlack = ({ rgba }: RgbaImage): boolean => {
  for (let i = 0; i < rgba.length; i += 64) {
    if (rgba[i + 3] !== 0 && Math.max(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) > 6) return false;
  }
  return true;
};

export function createTrueColorCloudsLoader(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn; codec?: ImageCodec }> = {},
): LoadTrueColorClouds {
  const { fetchFn } = deps;
  const codec = deps.codec ?? browserImageCodec;
  const inTurn = limited(AT_ONCE);
  /** The services forbid browsers to keep their pictures, and most serve again ten minutes later. */
  const kept = new Map<string, Readonly<{ bytes: Uint8Array; type: string }>>();

  const keep = (url: string, bytes: Uint8Array, type: string): void => {
    kept.delete(url);
    kept.set(url, { bytes, type });
    let size = [...kept.values()].reduce((sum, entry) => sum + entry.bytes.length, 0);
    for (const [oldest, entry] of kept) {
      if (size <= KEPT_BYTES) return;
      kept.delete(oldest);
      size -= entry.bytes.length;
    }
  };

  /** Null when the service has no such thing. */
  const fetchOnce = async (url: string, types: readonly string[], signal: AbortSignal) => {
    const fetched = await fetchLiveHttpBytes({
      url,
      acceptContentTypes: types,
      timeoutMs: TIMEOUT_MS,
      signal,
      ...(fetchFn !== undefined ? { fetchFn } : {}),
    });
    if (fetched.ok) return { bytes: fetched.bytes, type: fetched.contentType };
    if (fetched.status === 404) return null;
    throw new Error(fetched.error);
  };

  const fetchBytes = (url: string, types: readonly string[], signal: AbortSignal) =>
    inTurn(async () => {
      try {
        return await fetchOnce(url, types, signal);
      } catch (error) {
        // A busy service refuses now and then.
        if (signal.aborted) throw error;
        return fetchOnce(url, types, signal);
      }
    });

  const fetchPicture = async (url: string, signal: AbortSignal): Promise<RgbaImage | null> => {
    const known = kept.get(url);
    const fetched = known ?? (await fetchBytes(url, [...PICTURE_TYPES, ...WORDS], signal));
    if (fetched === null || WORDS.includes(fetched.type)) return null;
    keep(url, fetched.bytes, fetched.type);
    return codec.decode(fetched.bytes, fetched.type);
  };

  const newestTime = async (
    source: CloudPictureSource,
    atMs: number,
    wallMs: number,
    signal: AbortSignal,
  ): Promise<number | null> => {
    const url = cloudTimesUrl(source, atMs, wallMs);
    if (url === null) return Math.floor(atMs / source.stepMs) * source.stepMs;
    const list = await fetchBytes(url, LIST_TYPES, signal);
    return list && newestTimeIn(source, new TextDecoder().decode(list.bytes), atMs);
  };

  /** Japan's tiles, drawn anew with the rows of this map. */
  const pictureFromTiles = async (
    takenAtMs: number,
    at: Readonly<{ x: number; y: number; width: number; height: number }>,
    worldPx: number,
    signal: AbortSignal,
  ): Promise<RgbaImage | null> => {
    const zoom = Math.round(Math.log2(worldPx / JMA_TILE_PX));
    /** The row of the tiles for a row of this map. */
    const rowOf = (row: number): number => {
      const lat = ((90 - ((row + 0.5) / (worldPx / 2)) * 180) * Math.PI) / 180;
      return (0.5 - Math.asinh(Math.tan(lat)) / (2 * Math.PI)) * worldPx - 0.5;
    };
    const firstY = Math.floor(rowOf(at.y) / JMA_TILE_PX);
    const lastY = Math.floor((rowOf(at.y + at.height - 1) + 1) / JMA_TILE_PX);
    const firstX = Math.floor(at.x / JMA_TILE_PX);
    const lastX = Math.floor((at.x + at.width - 1) / JMA_TILE_PX);
    const across = lastX - firstX + 1;
    const wide = across * JMA_TILE_PX;
    const high = (lastY - firstY + 1) * JMA_TILE_PX;
    const joined = new Uint8Array(wide * high * 4);
    const tiles = await Promise.all(
      Array.from({ length: across * (lastY - firstY + 1) }, async (_, n) => {
        const tx = firstX + (n % across);
        const ty = firstY + Math.floor(n / across);
        const tile = await fetchPicture(jmaTileUrl(takenAtMs, zoom, tx % 2 ** zoom, ty), signal);
        if (tile === null) return false;
        for (let row = 0; row < JMA_TILE_PX; row++) {
          const from = row * JMA_TILE_PX * 4;
          const to = (((ty - firstY) * JMA_TILE_PX + row) * wide + (tx - firstX) * JMA_TILE_PX) * 4;
          joined.set(tile.rgba.subarray(from, from + JMA_TILE_PX * 4), to);
        }
        return true;
      }),
    );
    if (tiles.filter(Boolean).length < tiles.length / 2) return null;
    const rgba = new Uint8Array(at.width * at.height * 4).fill(255);
    for (let row = 0; row < at.height; row++) {
      const exact = rowOf(at.y + row) - firstY * JMA_TILE_PX;
      const above = Math.min(high - 2, Math.max(0, Math.floor(exact)));
      const share = Math.min(1, Math.max(0, exact - above));
      for (let column = 0; column < at.width; column++) {
        const i = (above * wide + column + at.x - firstX * JMA_TILE_PX) * 4;
        const o = (row * at.width + column) * 4;
        for (let c = 0; c < 3; c++) {
          rgba[o + c] = joined[i + c]! * (1 - share) + joined[i + wide * 4 + c]! * share + 0.5;
        }
      }
    }
    return { width: at.width, height: at.height, rgba };
  };

  const pictureOf = async (
    region: CloudRegionId,
    source: CloudPictureSource,
    takenAtMs: number,
    worldPx: number,
    signal: AbortSignal,
  ): Promise<PlacedPicture | null> => {
    const perDeg = worldPx / 360;
    const { fromDeg, toDeg } = CLOUD_REGIONS[region];
    const x = Math.floor((fromDeg - JOINT_HALF_DEG + 180) * perDeg);
    const width = Math.ceil((toDeg + JOINT_HALF_DEG + 180) * perDeg) - x;
    const y = Math.floor((90 - SEEN_LATITUDE_DEG) * perDeg);
    const height = worldPx / 2 - 2 * y;
    const placed = (picture: RgbaImage): PlacedPicture | null =>
      isBlack(picture) ? null : { ...picture, x, y, reading: source.reading };
    if (source.service === "jma") {
      const picture = await pictureFromTiles(takenAtMs, { x, y, width, height }, worldPx, signal);
      return picture && placed(picture);
    }
    // No service draws across 180°, so what goes beyond is asked for on the other side.
    const cuts = x + width > worldPx ? [x, worldPx, x + width] : [x, x + width];
    const rgba = new Uint8Array(width * height * 4);
    for (const [n, from] of cuts.slice(0, -1).entries()) {
      const to = cuts[n + 1]!;
      const shift = from >= worldPx ? 360 : 0;
      const box = [
        from / perDeg - 180 - shift,
        90 - (y + height) / perDeg,
        to / perDeg - 180 - shift,
        90 - y / perDeg,
      ] as const;
      const url = cloudPictureUrl(source, takenAtMs, box, { width: to - from, height });
      const picture = url === null ? null : await fetchPicture(url, signal);
      if (picture === null) return null;
      if (picture.width !== to - from || picture.height !== height) throw new Error("wrong size");
      for (let row = 0; row < height; row++) {
        const start = row * picture.width * 4;
        rgba.set(
          picture.rgba.subarray(start, start + picture.width * 4),
          (row * width + from - x) * 4,
        );
      }
    }
    return placed({ width, height, rgba });
  };

  /** The newest picture at or before the time, or the one before that. */
  const newestPicture = async (
    region: CloudRegionId,
    source: CloudPictureSource,
    { atMs, wallMs, widthPx }: TrueColorCloudsRequest,
    signal: AbortSignal,
  ): Promise<Readonly<{ takenAtMs: number; picture: PlacedPicture }> | null> => {
    const newest = await newestTime(source, atMs, wallMs, signal);
    if (newest === null) return null;
    for (const takenAtMs of [newest, newest - source.stepMs]) {
      if (atMs - takenAtMs > FARTHEST_BEHIND_MS) return null;
      const picture = await pictureOf(region, source, takenAtMs, widthPx, signal);
      if (picture !== null) return { takenAtMs, picture };
    }
    return null;
  };

  const regionAt = async (
    region: CloudRegionId,
    request: TrueColorCloudsRequest,
    signal: AbortSignal,
  ): Promise<RegionPictures | null> => {
    const sources = cloudSourcesFor(region, request.atMs, request.wallMs);
    const sun = daylightIn(region, request.atMs);
    if (sources.day === sources.night) {
      const both = await newestPicture(region, sources.day, request, signal);
      return both && { region, takenAtMs: both.takenAtMs, day: both.picture, night: both.picture };
    }
    const [day, night] = await Promise.all([
      sun.day ? newestPicture(region, sources.day, request, signal) : null,
      sun.night ? newestPicture(region, sources.night, request, signal) : null,
    ]);
    const takenAtMs = (day ?? night)?.takenAtMs;
    if (takenAtMs === undefined) return null;
    return { region, takenAtMs, day: day?.picture ?? null, night: night?.picture ?? null };
  };

  const dailyFor = async (
    { atMs, wallMs, widthPx }: TrueColorCloudsRequest,
    signal: AbortSignal,
  ): Promise<Readonly<{ dayMs: number; picture: RgbaImage }> | null> => {
    const dayMs = dailyDayFor(atMs, wallMs);
    const time = new Date(dayMs).toISOString().slice(0, 10);
    for (const layers of dailyLayersFor(dayMs)) {
      const url = gibsPictureUrl({ layers, time, type: "image/jpeg" }, [-180, -90, 180, 90], {
        width: widthPx,
        height: widthPx / 2,
      });
      const picture = await fetchPicture(url, signal);
      if (picture === null || isBlack(picture)) continue;
      clearWhatIsBlack(picture);
      return { dayMs, picture };
    }
    return null;
  };

  return async (request, signal) => {
    const { widthPx, atMs, dayOnly } = request;
    const height = widthPx / 2;
    const [daily, ...regions] = await Promise.allSettled([
      dailyFor(request, signal),
      ...(dayOnly ? [] : CLOUD_REGION_IDS.map((region) => regionAt(region, request, signal))),
    ] as const);
    signal.throwIfAborted();
    const failed = [daily, ...regions].filter((result) => result.status === "rejected");
    const world = daily.status === "fulfilled" ? daily.value : null;
    const seen = regions.flatMap((result) =>
      result.status === "fulfilled" && result.value !== null ? [result.value] : [],
    );
    if (world === null && seen.length === 0) {
      if (failed.length > 0) throw failed[0]!.reason;
      return null;
    }
    const shared = { dailyDayMs: world?.dayMs ?? null, partly: failed.length > 0 };
    if (dayOnly) {
      return world && { ...shared, day: await codec.encode(world.picture), night: null, regions: [] };
    }
    const joined = joinClouds(widthPx, height, seen, world?.picture ?? null, atMs);
    const [day, night] = await Promise.all(
      [joined.day, joined.night].map((rgba) => codec.encode({ width: widthPx, height, rgba })),
    );
    return {
      ...shared,
      day: day!,
      night: night!,
      regions: seen.map(({ region, takenAtMs }) => ({ region, takenAtMs })),
    };
  };
}
