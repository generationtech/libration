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
/** Where the pictures of the clouds come from: their addresses, and which times there are. */

import { GIBS_WMS_ENDPOINT } from "./cloudsGibsWms";
import type { CloudPictureReading, CloudRegionId } from "./trueColorCloudsMosaic";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
export const CLOUD_DAY_MS = 24 * HOUR_MS;

const GIBS_TIMES = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0";
const EUMETSAT = "https://view.eumetsat.int/geoserver";
const JMA = "https://www.jma.go.jp/bosai/himawari/data/satimg";

/** The Japanese service keeps its color tiles for about five days. */
const JMA_KEPT_MS = 4.5 * CLOUD_DAY_MS;
/** Its list of times reaches this far back. */
export const JMA_LISTED_MS = 30 * HOUR_MS;

export type CloudPictureSource = Readonly<{
  reading: CloudPictureReading;
  /** Time between two pictures. */
  stepMs: number;
}> &
  (
    | Readonly<{ service: "gibs"; layer: string; type: "image/jpeg" | "image/png" }>
    | Readonly<{ service: "eumetsat"; workspace: string; layer: string; type: "image/jpeg" }>
    | Readonly<{ service: "jma"; type: "image/jpeg" }>
  );

const TEN = 10 * MINUTE_MS;

const gibs = (
  layer: string,
  reading: CloudPictureReading,
  type: "image/jpeg" | "image/png" = "image/jpeg",
): CloudPictureSource => ({ service: "gibs", layer, reading, type, stepMs: TEN });

const eumetsat = (
  workspace: string,
  layer: string,
  reading: CloudPictureReading,
  stepMs: number,
): CloudPictureSource => ({ service: "eumetsat", workspace, layer, reading, type: "image/jpeg", stepMs });

const GOES_WEST = gibs("GOES-West_ABI_GeoColor", "geoColor");
const GOES_EAST = gibs("GOES-East_ABI_GeoColor", "geoColor");
const METEOSAT = eumetsat("mtg_fd", "rgb_geocolour", "geoColor", TEN);
const INDIAN_DAY = eumetsat("msg_iodc", "rgb_natural", "naturalColor", 15 * MINUTE_MS);
const INDIAN_NIGHT = eumetsat("msg_iodc", "ir108", "coldGray", 15 * MINUTE_MS);
const HIMAWARI_COLOR: CloudPictureSource = {
  service: "jma",
  reading: "trueColor",
  type: "image/jpeg",
  stepMs: TEN,
};
const HIMAWARI_RED = gibs("Himawari_AHI_Band3_Red_Visible_1km", "redLight");
const HIMAWARI_NIGHT = gibs("Himawari_AHI_Band13_Clean_Infrared", "coldGibs", "image/png");

/** One picture serves day and night where both name the same source. */
export function cloudSourcesFor(
  region: CloudRegionId,
  atMs: number,
  wallMs: number,
): Readonly<{ day: CloudPictureSource; night: CloudPictureSource }> {
  switch (region) {
    case "goesWest":
      return { day: GOES_WEST, night: GOES_WEST };
    case "goesEast":
      return { day: GOES_EAST, night: GOES_EAST };
    case "meteosat":
      return { day: METEOSAT, night: METEOSAT };
    case "indianOcean":
      return { day: INDIAN_DAY, night: INDIAN_NIGHT };
    case "himawari":
      return {
        day: wallMs - atMs < JMA_KEPT_MS ? HIMAWARI_COLOR : HIMAWARI_RED,
        night: HIMAWARI_NIGHT,
      };
  }
}

const isoSeconds = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}Z`;

/** West, south, east, and north, in degrees. */
export type Box = readonly [number, number, number, number];
export type PictureSize = Readonly<{ width: number; height: number }>;

export function gibsPictureUrl(
  { layers, time, type }: Readonly<{ layers: string; time: string; type: string }>,
  box: Box,
  { width, height }: PictureSize,
): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetMap",
    LAYERS: layers,
    STYLES: "",
    SRS: "EPSG:4326",
    BBOX: box.join(","),
    WIDTH: String(width),
    HEIGHT: String(height),
    FORMAT: type,
    ...(type === "image/png" ? { TRANSPARENT: "TRUE" } : {}),
    TIME: time,
  });
  return `${GIBS_WMS_ENDPOINT}?${params.toString()}`;
}

/** Null for the tiles of Japan, which have addresses of their own. */
export function cloudPictureUrl(
  source: CloudPictureSource,
  takenAtMs: number,
  box: Box,
  size: PictureSize,
): string | null {
  const time = isoSeconds(takenAtMs);
  if (source.service === "jma") return null;
  if (source.service === "gibs") {
    return gibsPictureUrl({ layers: source.layer, time, type: source.type }, box, size);
  }
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.3.0",
    REQUEST: "GetMap",
    LAYERS: `${source.workspace}:${source.layer}`,
    STYLES: "",
    CRS: "CRS:84",
    BBOX: box.join(","),
    WIDTH: String(size.width),
    HEIGHT: String(size.height),
    FORMAT: source.type,
    TIME: time,
  });
  return `${EUMETSAT}/wms?${params.toString()}`;
}

/** What tells which times there are up to `atMs`; null when every regular time may be there. */
export function cloudTimesUrl(source: CloudPictureSource, atMs: number, wallMs: number): string | null {
  switch (source.service) {
    case "gibs":
      return `${GIBS_TIMES}/${source.layer}/default/2km/all/${isoSeconds(atMs - 2 * HOUR_MS)}--${isoSeconds(atMs)}.xml`;
    case "eumetsat":
      return wallMs - atMs < 6 * HOUR_MS
        ? `${EUMETSAT}/${source.workspace}/${source.layer}/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities`
        : null;
    case "jma":
      return wallMs - atMs < JMA_LISTED_MS ? `${JMA}/targetTimes_fd.json` : null;
  }
}

/** The newest time at or before `atMs` in such a list. */
export function newestTimeIn(source: CloudPictureSource, text: string, atMs: number): number | null {
  const regular = Math.floor(atMs / source.stepMs) * source.stepMs;
  if (source.service === "jma") {
    const times = [...text.matchAll(/"basetime"\s*:\s*"(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)"/g)].map(
      ([, y, mo, d, h, mi, s]) => Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +s!),
    );
    const known = times.filter((time) => time <= atMs);
    return known.length === 0 ? null : Math.max(...known);
  }
  const listed =
    source.service === "gibs"
      ? /<Domain>([^<]*)<\/Domain>/.exec(text)?.[1]
      : /<Dimension[^>]*\bname="time"[^>]*\bdefault="([^"]*)"/.exec(text)?.[1];
  const times = (listed?.match(/\d{4}-\d{2}-\d{2}T[\d:]+(?:\.\d+)?Z/g) ?? []).map((time) => Date.parse(time));
  return times.length === 0 ? null : Math.min(regular, Math.max(...times));
}

/** A tile of Web Mercator, as Japan's service cuts the world. */
export const JMA_TILE_PX = 256;

export function jmaTileUrl(takenAtMs: number, zoom: number, x: number, y: number): string {
  const time = new Date(takenAtMs).toISOString().replace(/\D/g, "").slice(0, 14);
  return `${JMA}/${time}/fd/${time}/REP/ETC/${zoom}/${x}/${y}.jpg`;
}

const DAILY_LAYER = (satellite: string): string => `${satellite}_CorrectedReflectance_TrueColor`;

/** Pictures of the whole world, each from the passes of a day, best first. */
const DAILY: readonly Readonly<{ fromMs: number; toMs: number; layers: string }>[] = [
  { fromMs: Date.UTC(2023, 1, 10), toMs: Infinity, layers: DAILY_LAYER("VIIRS_NOAA21") },
  { fromMs: Date.UTC(2018, 0, 5), toMs: Infinity, layers: DAILY_LAYER("VIIRS_NOAA20") },
  { fromMs: Date.UTC(2015, 10, 24), toMs: Date.UTC(2026, 10, 2), layers: DAILY_LAYER("VIIRS_SNPP") },
  {
    fromMs: Date.UTC(2002, 6, 4),
    toMs: Date.UTC(2026, 11, 2),
    layers: `${DAILY_LAYER("MODIS_Terra")},${DAILY_LAYER("MODIS_Aqua")}`,
  },
  { fromMs: Date.UTC(2000, 1, 24), toMs: Date.UTC(2026, 11, 2), layers: DAILY_LAYER("MODIS_Terra") },
];
export const FIRST_DAILY_MS = Date.UTC(2000, 1, 24);

/** A day without a picture from the best satellite is rare, so two are enough. */
export function dailyLayersFor(dayMs: number): readonly string[] {
  return DAILY.filter(({ fromMs, toMs }) => dayMs >= fromMs && dayMs <= toMs)
    .slice(0, 2)
    .map(({ layers }) => layers);
}

/** The last passes of a day are in some hours after it ends. */
const DAILY_DONE_AFTER_MS = 6 * HOUR_MS;

/** The day of `atMs`, or the last one before it that is complete. */
export function dailyDayFor(atMs: number, wallMs: number): number {
  const lastDone = Math.floor((wallMs - DAILY_DONE_AFTER_MS) / CLOUD_DAY_MS) - 1;
  return Math.min(Math.floor(atMs / CLOUD_DAY_MS), lastDone) * CLOUD_DAY_MS;
}
