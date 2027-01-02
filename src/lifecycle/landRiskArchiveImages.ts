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
 * Fire danger for each day, and the risk of drought for every ten days, from the Copernicus
 * Emergency Management Service, fetched and painted anew.
 */

import { colorMapStartMs } from "../core/colorMaps";
import type { LandRiskKind } from "../core/landRisk";
import type { LoadInWorker } from "./archiveWorker";
import { paintLandRisk } from "./landRiskImage";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import {
  MAP_DAY_MS,
  fetchMapBytes,
  fetchPaintedMap,
  keepPaintedMaps,
  worldPictureUrl,
  type ColorMapRecord,
  type LoadColorMap,
  type PaintMapRequest,
  type PaintedMap,
} from "./worldPicture";

const FIRE_ENDPOINT = "https://maps.effis.emergency.copernicus.eu/gwis";
const DROUGHT_ENDPOINT = "https://drought.emergency.copernicus.eu/api/wms";
export const DROUGHT_TIMES_URL = `${DROUGHT_ENDPOINT}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetCapabilities`;

/** Fire danger is a forecast, and reaches this far ahead. */
export const FIRE_DANGER_AHEAD_MS = 8 * MAP_DAY_MS;

const HOUR_MS = 3_600_000;
/** The forecast of a day changes until the day is over. */
const FORECAST_GOOD_FOR_MS = 6 * HOUR_MS;
/** A single missing day is filled by one before it. */
const DAYS_TRIED = 3;

/** The newest map of drought is four to six weeks old. One much older says nothing about now. */
const DROUGHT_FARTHEST_BEHIND_MS = 80 * MAP_DAY_MS;
const DROUGHT_TIMES_GOOD_FOR_MS = 6 * HOUR_MS;

/**
 * Asked for a day before its record, the service for fire danger answers with its newest map, so
 * `fromMs` also keeps a wrong one away.
 */
export const LAND_RISK_RECORDS: Readonly<Record<LandRiskKind, ColorMapRecord>> = {
  fireDanger: { fromMs: Date.UTC(2024, 0, 1), detailedFromMs: Date.UTC(2024, 0, 1) },
  // Its cells are a whole degree wide, so that there is nothing more to see in a larger picture.
  drought: { fromMs: Date.UTC(2010, 0, 1), detailedFromMs: Infinity },
};

export function landRiskMapUrl({ kind, dayMs, detailed }: PaintMapRequest<LandRiskKind>): string {
  return kind === "fireDanger"
    ? worldPictureUrl(FIRE_ENDPOINT, {
        layer: "ecmwf.fwi",
        dayMs,
        widthPx: detailed ? 2880 : 1440,
      })
    : worldPictureUrl(DROUGHT_ENDPOINT, { layer: "rdria", dayMs, widthPx: 1440 });
}

export function paintLandRiskMap(
  request: PaintMapRequest<LandRiskKind>,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<PaintedMap | null> {
  return fetchPaintedMap(
    landRiskMapUrl(request),
    (source) => paintLandRisk(request.kind, source),
    signal,
    fetchFn,
  );
}

/** The start of the newest ten days there is a map of, from what the service says it has. */
export function newestDroughtMs(capabilities: string): number | null {
  const layer = capabilities.split("<Name>rdria</Name>")[1] ?? "";
  const extent = /<Extent name="time"[^>]*>([^<]*)</.exec(layer)?.[1] ?? "";
  const days = extent.match(/\d{4}-\d{2}-\d{2}/g);
  return days === null ? null : Date.parse(days[days.length - 1]!);
}

/** Finds the map to show, and has it painted by `paint`. */
export function createLandRiskMapLoader(
  paint: LoadInWorker<PaintMapRequest<LandRiskKind>, PaintedMap>,
  fetchFn?: LiveHttpFetchFn,
): LoadColorMap<LandRiskKind> {
  const mapOf = keepPaintedMaps(
    paint,
    ({ kind, dayMs }, paintedAtMs, nowMs) =>
      kind === "drought" ||
      paintedAtMs >= dayMs + MAP_DAY_MS ||
      nowMs - paintedAtMs < FORECAST_GOOD_FOR_MS,
  );

  let listed: Readonly<{ newestMs: number | null; askedAtMs: number }> | null = null;
  const newestDrought = async (nowMs: number, signal: AbortSignal): Promise<number | null> => {
    if (listed === null || nowMs - listed.askedAtMs >= DROUGHT_TIMES_GOOD_FOR_MS) {
      const xml = await fetchMapBytes(DROUGHT_TIMES_URL, "text/xml", signal, fetchFn);
      listed = { newestMs: newestDroughtMs(new TextDecoder().decode(xml)), askedAtMs: nowMs };
    }
    return listed.newestMs;
  };

  return async ({ kind, atMs, wallMs, detailed }, signal) => {
    const wantedMs = colorMapStartMs(kind, atMs);
    if (kind === "drought") {
      let dayMs = wantedMs;
      if (wallMs - wantedMs < DROUGHT_FARTHEST_BEHIND_MS) {
        const newestMs = await newestDrought(wallMs, signal);
        if (newestMs === null || wantedMs - newestMs > DROUGHT_FARTHEST_BEHIND_MS) return null;
        dayMs = Math.min(wantedMs, newestMs);
      }
      return mapOf({ kind, dayMs, detailed: false }, signal, wallMs);
    }
    for (let i = 0; i < DAYS_TRIED; i++) {
      const dayMs = wantedMs - i * MAP_DAY_MS;
      if (dayMs < LAND_RISK_RECORDS.fireDanger.fromMs) return null;
      const map = await mapOf({ kind, dayMs, detailed }, signal, wallMs);
      if (map !== null) return map;
    }
    return null;
  };
}
