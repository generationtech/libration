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
 * NASA's half-hourly images of rain and snow (IMERG, through GIBS), fetched and painted anew.
 * Painting takes long enough to be seen, so that part runs in a worker (`precipitation.worker.ts`)
 * where there is one.
 */

import type { LoadInWorker } from "./archiveWorker";
import { GIBS_WMS_ENDPOINT } from "./cloudsGibsWms";
import { decodeCloudsPngRgba, encodeRgbaPng } from "./cloudsPng";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { paintPrecipitation } from "./precipitationImage";

const GIBS_LAYER = "IMERG_Precipitation_Rate_30min";
const GIBS_TIMES_URL = `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/${GIBS_LAYER}/default/2km/all`;

export const PRECIPITATION_IMAGE_MS = 30 * 60_000;
/** The newest image is five to eight hours old. One much older says nothing about now. */
export const PRECIPITATION_FARTHEST_BEHIND_MS = 12 * 3_600_000;

const DAY_MS = 24 * 3_600_000;
const TIMEOUT_MS = 45_000;
/** A few single half hours are missing; the one before stands in. */
const TIMES_TRIED = 3;
const KEPT_IMAGES = 4;

const WIDTH_PX = 1800;
const HEIGHT_PX = 900;

export type PrecipitationImageRequest = Readonly<{
  /** The image of this instant is wanted, or the newest before it. */
  atMs: number;
  wallMs: number;
  /** Reads every measured value rather than one in four, which takes a few seconds longer. */
  detailed: boolean;
}>;

/** The image of exactly this half hour. */
export type PaintPrecipitationRequest = Readonly<{ takenAtMs: number; detailed: boolean }>;

export type PrecipitationImage = Readonly<{ takenAtMs: number; png: Uint8Array }>;

/** Null when NASA has no image near that time; rejects when it could not be asked. */
export type LoadPrecipitationImage = (
  request: PrecipitationImageRequest,
  signal: AbortSignal,
) => Promise<PrecipitationImage | null>;

const isoSeconds = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}Z`;

export function precipitationImageUrl(takenAtMs: number, detailed: boolean): string {
  const scale = detailed ? 2 : 1;
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetMap",
    LAYERS: GIBS_LAYER,
    STYLES: "",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: String(WIDTH_PX * scale),
    HEIGHT: String(HEIGHT_PX * scale),
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: isoSeconds(takenAtMs),
  });
  return `${GIBS_WMS_ENDPOINT}?${params.toString()}`;
}

/** The last time in a WMTS list of times such as `a/b/PT30M,c/d/PT30M`; null when it is empty. */
export function newestListedTimeMs(xml: string): number | null {
  const listed = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1] ?? "";
  const times = (listed.match(/\d{4}-\d{2}-\d{2}(T[\d:]+Z)?/g) ?? []).map((time) => Date.parse(time));
  const known = times.filter(Number.isFinite);
  return known.length === 0 ? null : Math.max(...known);
}

async function fetchBytes(
  url: string,
  type: string,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<Uint8Array> {
  const fetched = await fetchLiveHttpBytes({
    url,
    acceptContentTypes: [type],
    timeoutMs: TIMEOUT_MS,
    signal,
    ...(fetchFn !== undefined ? { fetchFn } : {}),
  });
  if (!fetched.ok) throw new Error(fetched.error);
  return fetched.bytes;
}

/** Null when there is no image of this time, which NASA answers with an empty one. */
export async function paintPrecipitationImage(
  { takenAtMs, detailed }: PaintPrecipitationRequest,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<Uint8Array | null> {
  const url = precipitationImageUrl(takenAtMs, detailed);
  const decoded = decodeCloudsPngRgba(await fetchBytes(url, "image/png", signal, fetchFn));
  if (decoded === null) throw new Error("unreadable image");
  if (decoded.opaqueRatio === 0) return null;
  const painted = paintPrecipitation(decoded, detailed ? 2 : 1);
  const png = encodeRgbaPng(painted.width, painted.height, painted.rgba);
  if (png === null) throw new Error("image could not be made");
  return png;
}

/** Finds the image to show, and has it painted by `paint`. */
export function createPrecipitationImageLoader(
  paint: LoadInWorker<PaintPrecipitationRequest, Uint8Array>,
  fetchFn?: LiveHttpFetchFn,
): LoadPrecipitationImage {
  /** The newest image stays the newest for hours, and is asked for again and again. */
  const kept = new Map<string, PrecipitationImage>();

  const newestImageMs = async (wallMs: number, signal: AbortSignal): Promise<number | null> => {
    const url = `${GIBS_TIMES_URL}/${isoSeconds(wallMs - DAY_MS)}--${isoSeconds(wallMs)}.xml`;
    const xml = await fetchBytes(url, "text/xml", signal, fetchFn);
    return newestListedTimeMs(new TextDecoder().decode(xml));
  };

  const imageOf = async (
    request: PaintPrecipitationRequest,
    signal: AbortSignal,
  ): Promise<PrecipitationImage | null> => {
    const key = `${request.takenAtMs}:${request.detailed}`;
    const known = kept.get(key);
    if (known !== undefined) return known;
    const png = await paint(request, signal);
    if (png === null) return null;
    const image = { takenAtMs: request.takenAtMs, png };
    kept.set(key, image);
    if (kept.size > KEPT_IMAGES) kept.delete(kept.keys().next().value!);
    return image;
  };

  return async ({ atMs, wallMs, detailed }, signal) => {
    const wantedMs = Math.floor(atMs / PRECIPITATION_IMAGE_MS) * PRECIPITATION_IMAGE_MS;
    let firstMs = wantedMs;
    if (wallMs - wantedMs < DAY_MS) {
      const newestMs = await newestImageMs(wallMs, signal);
      if (newestMs === null) return null;
      firstMs = Math.min(wantedMs, newestMs);
    }
    for (let i = 0; i < TIMES_TRIED; i++) {
      const takenAtMs = firstMs - i * PRECIPITATION_IMAGE_MS;
      if (wantedMs - takenAtMs > PRECIPITATION_FARTHEST_BEHIND_MS) return null;
      const image = await imageOf({ takenAtMs, detailed }, signal);
      if (image !== null) return image;
    }
    return null;
  };
}
