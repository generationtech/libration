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
 * The record of past tropical storms that comes with the app.
 *
 * The file is gzipped. Inside is a line of JSON, `{ storms }`, each storm as
 * `[name, step, count, lat, lon]`: the six hours since 1970 in which it begins, its number of places, and
 * the first of them in tenths of a degree. Then come three columns of bytes, each with every place of every
 * storm: steps north and steps east from the place before, in tenths of a degree, and the wind in knots.
 */

import type { Storm, StormFix } from "./tropicalStorms";

export const STORM_RECORD_STEP_MS = 6 * 3_600_000;

/** The record holds the storms that began from 1980 to the end of 2025. Live sources have the later ones. */
export const STORM_RECORD_FROM_MS = Date.UTC(1980, 0, 1);
export const STORM_RECORD_UNTIL_MS = Date.UTC(2026, 0, 1);

export type StormRecordHeader = {
  readonly storms: readonly (readonly [
    name: string,
    step: number,
    count: number,
    lat: number,
    lon: number,
  ])[];
};

export type StormRecord = {
  /** The storms that were there at any time between the two. */
  readonly stormsBetween: (fromMs: number, toMs: number) => readonly Storm[];
};

export function decodeStormRecord(bytes: Uint8Array): StormRecord {
  const headerEnd = bytes.indexOf(0x0a);
  const { storms } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(0, headerEnd)),
  ) as StormRecordHeader;
  const count = storms.reduce((sum, storm) => sum + storm[2], 0);
  if (headerEnd < 0 || bytes.length !== headerEnd + 1 + 3 * count) {
    throw new Error("The record of storms is not whole");
  }
  const north = new Int8Array(bytes.buffer, bytes.byteOffset + headerEnd + 1, count);
  const east = new Int8Array(bytes.buffer, north.byteOffset + count, count);
  const wind = new Uint8Array(bytes.buffer, east.byteOffset + count, count);

  let next = 0;
  const entries = storms.map(([name, step, places, lat, lon]) => {
    const first = next;
    next += places;
    const fromMs = step * STORM_RECORD_STEP_MS;
    return { name, first, places, lat, lon, fromMs, toMs: fromMs + (places - 1) * STORM_RECORD_STEP_MS };
  });

  const stormOf = ({ name, first, places, lat, lon, fromMs }: (typeof entries)[number]): Storm => {
    const track: StormFix[] = [];
    let latTenths = lat;
    let lonTenths = lon;
    for (let i = 0; i < places; i++) {
      latTenths += north[first + i]!;
      lonTenths += east[first + i]!;
      track.push({
        timeMs: fromMs + i * STORM_RECORD_STEP_MS,
        latDeg: latTenths / 10,
        lonDeg: lonTenths / 10,
        windKt: wind[first + i]!,
        pressureHpa: null,
        reach: null,
      });
    }
    return { id: `record-${first}`, name, track, forecast: [], issuedMs: null, isOver: true };
  };

  return {
    stormsBetween: (fromMs, toMs) =>
      entries.filter((entry) => entry.fromMs <= toMs && entry.toMs >= fromMs).map(stormOf),
  };
}
