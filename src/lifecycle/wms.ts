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

/** Addresses of pictures from a web map service, and the times such a service lists. */

/** West, south, east, and north, in degrees. */
export type Box = readonly [number, number, number, number];
export type PictureSize = Readonly<{ width: number; height: number }>;

/** The address of a picture with as many degrees to a pixel one way as the other. */
export function wmsPictureUrl(
  endpoint: string,
  { layer, type, takenAtMs }: Readonly<{ layer: string; type: string; takenAtMs: number }>,
  box: Box,
  { width, height }: PictureSize,
): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.3.0",
    REQUEST: "GetMap",
    LAYERS: layer,
    STYLES: "",
    CRS: "CRS:84",
    BBOX: box.join(","),
    WIDTH: String(width),
    HEIGHT: String(height),
    FORMAT: type,
    ...(type === "image/png" ? { TRANSPARENT: "TRUE" } : {}),
    TIME: isoSeconds(takenAtMs),
  });
  return `${endpoint}?${params.toString()}`;
}

/** What a service offers, its times among it. */
export const wmsCapabilitiesUrl = (endpoint: string): string =>
  `${endpoint}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities`;

export const isoSeconds = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}Z`;

const timesIn = (text: string): number[] =>
  (text.match(/\d{4}-\d{2}-\d{2}T[\d:]+(?:\.\d+)?Z/g) ?? []).map((time) => Date.parse(time));

/** The newest time a service with one layer has; null when it names none. */
export function newestWmsTimeIn(capabilities: string): number | null {
  const named = /<Dimension[^>]*\bname="time"[^>]*\bdefault="([^"]*)"/.exec(capabilities)?.[1];
  const times = timesIn(named ?? "");
  return times.length === 0 ? null : Math.max(...times);
}

/** Every time a service with one layer lists one by one. */
export function wmsTimesIn(capabilities: string): readonly number[] {
  return timesIn(/<Dimension[^>]*\bname="time"[^>]*>([^<]*)</.exec(capabilities)?.[1] ?? "");
}
