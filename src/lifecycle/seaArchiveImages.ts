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
 * NASA's daily maps of the sea (GHRSST, through GIBS), fetched and painted anew. Painting takes
 * long enough to be seen, so that part runs in a worker (`sea.worker.ts`) where there is one.
 */

import type { SeaGrid, SeaKind } from "../core/seaInColor";
import type { LoadInWorker } from "./archiveWorker";
import { GIBS_WMS_ENDPOINT } from "./cloudsGibsWms";
import { decodeCloudsPngRgba, encodeRgbaPng } from "./cloudsPng";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { newestListedTimeMs } from "./precipitationArchiveImages";
import { paintSea } from "./seaImage";

const GIBS_WMTS = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0";

export const SEA_DAY_MS = 24 * 3_600_000;
/** The newest map is one or two days old. One much older says nothing about now. */
export const SEA_FARTHEST_BEHIND_MS = 10 * SEA_DAY_MS;

const TIMEOUT_MS = 60_000;
/** Now and then up to two days are missing; the one before stands in. */
const DAYS_TRIED = 4;
const KEPT_MAPS = 4;

/** `MUR25` and `AVHRR-OI` measure every quarter of a degree, `MUR` every hundredth. */
const PRODUCTS: Readonly<Record<SeaKind, string>> = {
  seaTemperature: "Sea_Surface_Temperature",
  seaTemperatureAnomaly: "Sea_Surface_Temperature_Anomalies",
  seaIce: "Sea_Ice_Concentration",
};

const MUR25_FIRST_MS = Date.UTC(2002, 8, 1);

/** From when on there are maps, and detailed ones. */
export const SEA_RECORDS: Readonly<Record<SeaKind, Readonly<{ fromMs: number; detailedFromMs: number }>>> = {
  seaTemperature: { fromMs: Date.UTC(1981, 8, 1), detailedFromMs: MUR25_FIRST_MS },
  seaTemperatureAnomaly: { fromMs: MUR25_FIRST_MS, detailedFromMs: Date.UTC(2019, 6, 23) },
  seaIce: { fromMs: MUR25_FIRST_MS, detailedFromMs: MUR25_FIRST_MS },
};

export type SeaMapRequest = Readonly<{
  kind: SeaKind;
  /** The map of this instant's day is wanted, or the newest before it. */
  atMs: number;
  wallMs: number;
  /** As sharp as a large screen, which takes a few seconds longer. */
  detailed: boolean;
}>;

/** The map of exactly this day. */
export type PaintSeaRequest = Readonly<{ kind: SeaKind; dayMs: number; detailed: boolean }>;

export type PaintedSea = Readonly<{ png: Uint8Array; grid: SeaGrid }>;
export type SeaMap = PaintedSea & Readonly<{ dayMs: number }>;

/** Null when NASA has no map near that time; rejects when it could not be asked. */
export type LoadSeaMap = (request: SeaMapRequest, signal: AbortSignal) => Promise<SeaMap | null>;

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

function gibsLayer(kind: SeaKind, dayMs: number, detailed: boolean): string {
  const from = dayMs < MUR25_FIRST_MS ? "AVHRR-OI" : detailed ? "MUR" : "MUR25";
  return `GHRSST_L4_${from}_${PRODUCTS[kind]}`;
}

export function seaMapUrl({ kind, dayMs, detailed }: PaintSeaRequest): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetMap",
    LAYERS: gibsLayer(kind, dayMs, detailed),
    STYLES: "",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: detailed ? "3600" : "1440",
    HEIGHT: detailed ? "1800" : "720",
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: isoDay(dayMs),
  });
  return `${GIBS_WMS_ENDPOINT}?${params.toString()}`;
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

/** Null when there is no map of this day, which NASA answers with an empty one. */
export async function paintSeaMap(
  request: PaintSeaRequest,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<PaintedSea | null> {
  const decoded = decodeCloudsPngRgba(
    await fetchBytes(seaMapUrl(request), "image/png", signal, fetchFn),
  );
  if (decoded === null) throw new Error("unreadable map");
  if (decoded.opaqueRatio === 0) return null;
  const grid = paintSea(request.kind, decoded);
  const png = encodeRgbaPng(decoded.width, decoded.height, decoded.rgba);
  if (png === null) throw new Error("map could not be made");
  return { png, grid };
}

/** Finds the map to show, and has it painted by `paint`. */
export function createSeaMapLoader(
  paint: LoadInWorker<PaintSeaRequest, PaintedSea>,
  fetchFn?: LiveHttpFetchFn,
): LoadSeaMap {
  /** The newest map stays the newest for a day, and is asked for again and again. */
  const kept = new Map<string, SeaMap>();

  const newestDayMs = async (
    { kind, wallMs, detailed }: SeaMapRequest,
    signal: AbortSignal,
  ): Promise<number | null> => {
    const grid = detailed ? "1km" : "2km";
    const days = `${isoDay(wallMs - SEA_FARTHEST_BEHIND_MS)}--${isoDay(wallMs)}`;
    const url = `${GIBS_WMTS}/${gibsLayer(kind, wallMs, detailed)}/default/${grid}/all/${days}.xml`;
    const xml = await fetchBytes(url, "text/xml", signal, fetchFn);
    return newestListedTimeMs(new TextDecoder().decode(xml));
  };

  const mapOf = async (request: PaintSeaRequest, signal: AbortSignal): Promise<SeaMap | null> => {
    const key = `${request.kind}:${request.dayMs}:${request.detailed}`;
    const known = kept.get(key);
    if (known !== undefined) return known;
    const painted = await paint(request, signal);
    if (painted === null) return null;
    const map = { ...painted, dayMs: request.dayMs };
    kept.set(key, map);
    if (kept.size > KEPT_MAPS) kept.delete(kept.keys().next().value!);
    return map;
  };

  return async (request, signal) => {
    const { kind, atMs, wallMs, detailed } = request;
    const wantedMs = Math.floor(atMs / SEA_DAY_MS) * SEA_DAY_MS;
    let firstMs = wantedMs;
    if (wallMs - wantedMs < SEA_FARTHEST_BEHIND_MS) {
      const newestMs = await newestDayMs(request, signal);
      if (newestMs === null) return null;
      firstMs = Math.min(wantedMs, newestMs);
    }
    const { fromMs } = SEA_RECORDS[kind];
    for (let i = 0; i < DAYS_TRIED; i++) {
      const dayMs = firstMs - i * SEA_DAY_MS;
      if (dayMs < fromMs || wantedMs - dayMs > SEA_FARTHEST_BEHIND_MS) return null;
      const map = await mapOf({ kind, dayMs, detailed }, signal);
      if (map !== null) return map;
    }
    return null;
  };
}
