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
/** Asks a map service for pictures of the whole world, and keeps the last few that were painted. */

import type { ColorMapGrid, ColorMapKind } from "../core/colorMaps";
import type { LoadInWorker } from "./archiveWorker";
import { decodeCloudsPngRgba, encodeRgbaPng } from "./cloudsPng";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { RgbaImage } from "./precipitationImage";

export const MAP_DAY_MS = 24 * 3_600_000;

const TIMEOUT_MS = 60_000;
const KEPT_MAPS = 4;

export type ColorMapRequest<Kind extends ColorMapKind = ColorMapKind> = Readonly<{
  kind: Kind;
  /** The map of this instant's day is wanted, or the newest before it. */
  atMs: number;
  wallMs: number;
  /** As sharp as a large screen, which takes longer. */
  detailed: boolean;
}>;

/** The map of exactly this day. */
export type PaintMapRequest<Kind extends ColorMapKind = ColorMapKind> = Readonly<{
  kind: Kind;
  dayMs: number;
  detailed: boolean;
}>;

/** From when on a source has maps, and detailed ones. */
export type ColorMapRecord = Readonly<{ fromMs: number; detailedFromMs: number }>;

export type PaintedMap = Readonly<{ png: Uint8Array; grid: ColorMapGrid }>;
export type ColorMap = PaintedMap & Readonly<{ dayMs: number }>;

/** Null when the source has no map near that time; rejects when it could not be asked. */
export type LoadColorMap<Kind extends ColorMapKind = ColorMapKind> = (
  request: ColorMapRequest<Kind>,
  signal: AbortSignal,
) => Promise<ColorMap | null>;

export const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** The whole world, twice as wide as it is high. */
export function worldPictureUrl(
  endpoint: string,
  { layer, dayMs, widthPx }: Readonly<{ layer: string; dayMs: number; widthPx: number }>,
): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetMap",
    LAYERS: layer,
    STYLES: "",
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: String(widthPx),
    HEIGHT: String(widthPx / 2),
    FORMAT: "image/png",
    TRANSPARENT: "TRUE",
    TIME: isoDay(dayMs),
  });
  return `${endpoint}?${params.toString()}`;
}

export async function fetchMapBytes(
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

/** Null when the picture is empty, which is how a service says that it has none. */
export async function fetchPaintedMap(
  url: string,
  /** Recolors the picture in place. */
  paint: (source: RgbaImage) => ColorMapGrid,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<PaintedMap | null> {
  const decoded = decodeCloudsPngRgba(await fetchMapBytes(url, "image/png", signal, fetchFn));
  if (decoded === null) throw new Error("unreadable map");
  if (decoded.opaqueRatio === 0) return null;
  const grid = paint(decoded);
  const png = encodeRgbaPng(decoded.width, decoded.height, decoded.rgba);
  if (png === null) throw new Error("map could not be made");
  return { png, grid };
}

/** Paints a map once: the newest stays the newest for a day, and is asked for again and again. */
export function keepPaintedMaps<Kind extends ColorMapKind>(
  paint: LoadInWorker<PaintMapRequest<Kind>, PaintedMap>,
  isStillGood: (request: PaintMapRequest<Kind>, paintedAtMs: number, nowMs: number) => boolean = () => true,
): (request: PaintMapRequest<Kind>, signal: AbortSignal, nowMs: number) => Promise<ColorMap | null> {
  const kept = new Map<string, Readonly<{ map: ColorMap; paintedAtMs: number }>>();
  return async (request, signal, nowMs) => {
    const key = `${request.kind}:${request.dayMs}:${request.detailed}`;
    const known = kept.get(key);
    if (known !== undefined && isStillGood(request, known.paintedAtMs, nowMs)) return known.map;
    const painted = await paint(request, signal);
    if (painted === null) return null;
    const map = { ...painted, dayMs: request.dayMs };
    kept.delete(key);
    kept.set(key, { map, paintedAtMs: nowMs });
    if (kept.size > KEPT_MAPS) kept.delete(kept.keys().next().value!);
    return map;
  };
}
