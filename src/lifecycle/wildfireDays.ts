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
 * The fires that satellites saw on one day, from the tiles of NASA's Global Imagery Browse Services. Two tiles
 * hold the whole world with every sighting of the day, each with its place, minute, and strength.
 */

import type { FireSightings } from "../core/wildfires";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { readTileFeatures, type TileProperties } from "./mapboxVectorTile";
import { newestListedTimeMs } from "./precipitationArchiveImages";

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const TILES_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best";
const TIMEOUT_MS = 60_000;

type FireSatellite = Readonly<{ layer: string; scale: string; firstDay: string }>;

/** Sees a quarter as many fires as the others, in files a fifth of the size. */
const MODIS: FireSatellite = {
  layer: "MODIS_Combined_Thermal_Anomalies_All",
  scale: "1km",
  firstDay: "2002-07-04",
};
/** The best first. The next one stands in for a day that one has nothing for. */
const SATELLITES: readonly FireSatellite[] = [
  { layer: "VIIRS_NOAA20_Thermal_Anomalies_375m_All", scale: "500m", firstDay: "2020-01-01" },
  { layer: "VIIRS_NOAA21_Thermal_Anomalies_375m_All", scale: "500m", firstDay: "2024-01-17" },
  { layer: "VIIRS_SNPP_Thermal_Anomalies_375m_All", scale: "500m", firstDay: "2012-01-20" },
  MODIS,
];

export const FIRST_FIRE_DAY_MS = Date.parse(MODIS.firstDay);

/** `quick` asks for the smallest files there are, for time that runs fast. */
export type WildfireDayRequest = Readonly<{ dayMs: number; quick: boolean }>;
export type LoadWildfireDay = (
  request: WildfireDayRequest,
  signal: AbortSignal,
) => Promise<FireSightings | null>;

/** Null when no satellite has anything for the day. */
export async function readWildfireDay(
  { dayMs, quick }: WildfireDayRequest,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<FireSightings | null> {
  const day = new Date(dayMs).toISOString().slice(0, 10);
  const satellites = quick ? [MODIS] : SATELLITES;
  for (const satellite of satellites.filter(({ firstDay }) => firstDay <= day)) {
    if (!(await isListed(satellite, day, signal, fetchFn))) continue;
    const tiles = await Promise.all(
      [0, 1].map((column) => read(tileUrl(satellite, day, column), TILE_TYPES, signal, fetchFn)),
    );
    const found = tiles.filter((tile) => tile !== null);
    if (found.length > 0) return sightingsOf(found);
  }
  return null;
}

const tileUrl = ({ layer, scale }: FireSatellite, day: string, column: number): string =>
  `${TILES_URL}/${layer}/default/${day}/${scale}/0/0/${column}.mvt`;

/**
 * Whether the satellite has the day, by the server's list. Asking for a day it does not have looks to a
 * browser like a broken connection, because that answer lacks the header that lets a page read it.
 */
async function isListed(
  { layer, scale }: FireSatellite,
  day: string,
  signal: AbortSignal,
  fetchFn: LiveHttpFetchFn | undefined,
): Promise<boolean> {
  const url = `${TILES_URL}/1.0.0/${layer}/default/${scale}/all/${day}--${day}.xml`;
  const list = await read(url, LIST_TYPES, signal, fetchFn);
  return list !== null && newestListedTimeMs(new TextDecoder().decode(list)) !== null;
}

const LIST_TYPES = ["text/xml", "application/xml"];
const TILE_TYPES = [
  "application/octet",
  "application/octet-stream",
  "application/vnd.mapbox-vector-tile",
  "application/x-protobuf",
];
/** Some listed days are refused all the same. */
const NOT_THERE: readonly (number | undefined)[] = [400, 404];

/** Null when the server does not have it. */
async function read(
  url: string,
  acceptContentTypes: readonly string[],
  signal: AbortSignal,
  fetchFn: LiveHttpFetchFn | undefined,
): Promise<Uint8Array | null> {
  const result = await fetchLiveHttpBytes({
    url,
    acceptContentTypes,
    signal,
    timeoutMs: TIMEOUT_MS,
    ...(fetchFn ? { fetchFn } : {}),
  });
  if (result.ok) return result.bytes;
  if (NOT_THERE.includes(result.status)) return null;
  throw new Error(result.error);
}

const WANTED = [
  "LATITUDE",
  "LONGITUDE",
  "ACQ_DATE",
  "ACQ_TIME",
  "CONFIDENCE",
  "FRP",
  "TYPE",
] as const;

type Sighting = { lonDeg: number; latDeg: number; powerMw: number; minute: number };

/** Puts the sightings of all tiles in the order they were made. */
export function sightingsOf(tiles: readonly Uint8Array[]): FireSightings {
  const seen: Sighting[] = [];
  const dayMinutes = new Map<unknown, number>();
  const onFeature = (properties: TileProperties): void => {
    const { LATITUDE, LONGITUDE, ACQ_DATE, ACQ_TIME, FRP } = properties;
    if (!isFire(properties) || typeof ACQ_TIME !== "string") return;
    let dayMinute = dayMinutes.get(ACQ_DATE);
    if (dayMinute === undefined) {
      dayMinute = Date.parse(String(ACQ_DATE)) / MINUTE_MS;
      dayMinutes.set(ACQ_DATE, dayMinute);
    }
    const [hours, minutes] = ACQ_TIME.split(":");
    const sighting = {
      lonDeg: Number(LONGITUDE),
      latDeg: Number(LATITUDE),
      powerMw: Number(FRP),
      minute: dayMinute + Number(hours) * 60 + Number(minutes),
    };
    if (Object.values(sighting).every(Number.isFinite)) seen.push(sighting);
  };
  for (const tile of tiles) readTileFeatures(tile, WANTED, onFeature);
  seen.sort((a, b) => a.minute - b.minute);
  return {
    lonDeg: Float32Array.from(seen, ({ lonDeg }) => lonDeg),
    latDeg: Float32Array.from(seen, ({ latDeg }) => latDeg),
    powerMw: Float32Array.from(seen, ({ powerMw }) => powerMw),
    minute: Int32Array.from(seen, ({ minute }) => minute),
  };
}

const LEAST_PERCENT = 30;

/**
 * Leaves out what is doubtful, often the sun on water or metal, and what is known to be a volcano, a factory,
 * or a gas flare. Only files some months old tell the last.
 */
function isFire({ CONFIDENCE, TYPE }: TileProperties): boolean {
  const isDoubtful =
    typeof CONFIDENCE === "number"
      ? CONFIDENCE < LEAST_PERCENT
      : CONFIDENCE === "low" || CONFIDENCE === "l";
  return !isDoubtful && (TYPE === undefined || Number(TYPE) === 0);
}

/** A day's file still fills for some hours after the day is over. */
export const FIRE_DAY_SETTLES_MS = 6 * 3_600_000;
const DAYS_KEPT = 5;

/** Keeps the days that are complete, since each is needed for the day after it too. */
export function keepWildfireDays(load: LoadWildfireDay, nowMs: () => number): LoadWildfireDay {
  const kept = new Map<string, FireSightings | null>();
  return async (request, signal) => {
    const key = `${request.quick}:${request.dayMs}`;
    const known = kept.get(key);
    if (known !== undefined) return known;
    const askedAtMs = nowMs();
    const day = await load(request, signal);
    if (askedAtMs >= request.dayMs + DAY_MS + FIRE_DAY_SETTLES_MS) {
      kept.set(key, day);
      if (kept.size > DAYS_KEPT) kept.delete(kept.keys().next().value!);
    }
    return day;
  };
}
