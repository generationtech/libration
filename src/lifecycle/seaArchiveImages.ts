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

/** NASA's daily maps of the sea (GHRSST, through GIBS), fetched and painted anew. */

import type { SeaKind } from "../core/seaInColor";
import type { LoadInWorker } from "./archiveWorker";
import { GIBS_WMS_ENDPOINT } from "./cloudsGibsWms";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { newestListedTimeMs } from "./precipitationArchiveImages";
import { paintSea } from "./seaImage";
import {
  MAP_DAY_MS,
  fetchMapBytes,
  fetchPaintedMap,
  isoDay,
  keepPaintedMaps,
  worldPictureUrl,
  type ColorMapRecord,
  type ColorMapRequest,
  type LoadColorMap,
  type PaintMapRequest,
  type PaintedMap,
} from "./worldPicture";

const GIBS_WMTS = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0";

/** The newest map is one or two days old. One much older says nothing about now. */
const FARTHEST_BEHIND_MS = 10 * MAP_DAY_MS;
/** Now and then up to two days are missing; the one before stands in. */
const DAYS_TRIED = 4;

/** `MUR25` and `AVHRR-OI` measure every quarter of a degree, `MUR` every hundredth. */
const PRODUCTS: Readonly<Record<SeaKind, string>> = {
  seaTemperature: "Sea_Surface_Temperature",
  seaTemperatureAnomaly: "Sea_Surface_Temperature_Anomalies",
  seaIce: "Sea_Ice_Concentration",
};

const MUR25_FIRST_MS = Date.UTC(2002, 8, 1);

export const SEA_RECORDS: Readonly<Record<SeaKind, ColorMapRecord>> = {
  seaTemperature: { fromMs: Date.UTC(1981, 8, 1), detailedFromMs: MUR25_FIRST_MS },
  seaTemperatureAnomaly: { fromMs: MUR25_FIRST_MS, detailedFromMs: Date.UTC(2019, 6, 23) },
  seaIce: { fromMs: MUR25_FIRST_MS, detailedFromMs: MUR25_FIRST_MS },
};

function gibsLayer(kind: SeaKind, dayMs: number, detailed: boolean): string {
  const from = dayMs < MUR25_FIRST_MS ? "AVHRR-OI" : detailed ? "MUR" : "MUR25";
  return `GHRSST_L4_${from}_${PRODUCTS[kind]}`;
}

export function seaMapUrl({ kind, dayMs, detailed }: PaintMapRequest<SeaKind>): string {
  const layer = gibsLayer(kind, dayMs, detailed);
  return worldPictureUrl(GIBS_WMS_ENDPOINT, { layer, dayMs, widthPx: detailed ? 3600 : 1440 });
}

/** Null when there is no map of this day, which NASA answers with an empty one. */
export function paintSeaMap(
  request: PaintMapRequest<SeaKind>,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<PaintedMap | null> {
  return fetchPaintedMap(
    seaMapUrl(request),
    (source) => paintSea(request.kind, source),
    signal,
    fetchFn,
  );
}

/** Finds the map to show, and has it painted by `paint`. */
export function createSeaMapLoader(
  paint: LoadInWorker<PaintMapRequest<SeaKind>, PaintedMap>,
  fetchFn?: LiveHttpFetchFn,
): LoadColorMap<SeaKind> {
  const mapOf = keepPaintedMaps(paint);

  const newestDayMs = async (
    { kind, wallMs, detailed }: ColorMapRequest<SeaKind>,
    signal: AbortSignal,
  ): Promise<number | null> => {
    const grid = detailed ? "1km" : "2km";
    const days = `${isoDay(wallMs - FARTHEST_BEHIND_MS)}--${isoDay(wallMs)}`;
    const url = `${GIBS_WMTS}/${gibsLayer(kind, wallMs, detailed)}/default/${grid}/all/${days}.xml`;
    const xml = await fetchMapBytes(url, "text/xml", signal, fetchFn);
    return newestListedTimeMs(new TextDecoder().decode(xml));
  };

  return async (request, signal) => {
    const { kind, atMs, wallMs, detailed } = request;
    const wantedMs = Math.floor(atMs / MAP_DAY_MS) * MAP_DAY_MS;
    let firstMs = wantedMs;
    if (wallMs - wantedMs < FARTHEST_BEHIND_MS) {
      const newestMs = await newestDayMs(request, signal);
      if (newestMs === null) return null;
      firstMs = Math.min(wantedMs, newestMs);
    }
    const { fromMs } = SEA_RECORDS[kind];
    for (let i = 0; i < DAYS_TRIED; i++) {
      const dayMs = firstMs - i * MAP_DAY_MS;
      if (dayMs < fromMs || wantedMs - dayMs > FARTHEST_BEHIND_MS) return null;
      const map = await mapOf({ kind, dayMs, detailed }, signal, wallMs);
      if (map !== null) return map;
    }
    return null;
  };
}
