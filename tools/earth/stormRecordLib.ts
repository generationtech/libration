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
/** Cuts NOAA's record of storms (IBTrACS) down to what U.S. agencies say of each, every six hours. */

import { STORM_RECORD_STEP_MS, STORM_RECORD_UNTIL_MS, type StormRecordHeader } from "../../src/core/stormRecord";
import { UNNAMED_STORM } from "../../src/core/tropicalStorms";

/** Only these columns are read. Those of other countries' agencies have terms of their own. */
export type StormRow = {
  readonly id: string;
  readonly name: string;
  readonly timeMs: number;
  readonly lat: number;
  readonly lon: number;
  /** In knots, or null when not known. */
  readonly wind: number | null;
  /** What kind of weather it was, such as `TS`. Empty in some early years. */
  readonly status: string;
};

/** Not yet, or no longer, a tropical storm: a disturbance, a wave, a low, or a storm of middle latitudes. */
const NOT_TROPICAL = new Set(["DB", "WV", "LO", "MD", "EX", "ET", "PT"]);
/** Weaker ones never got a name, and the older the year, the fewer of them are on record. */
const LEAST_PEAK_KT = 34;

/** Rows of the file as it comes, a line at a time. Lines without a place from a U.S. agency are left out. */
export function stormRowReader(header: string): (line: string) => StormRow | null {
  const names = header.split(",");
  const column = (name: string): number => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`The file has no column ${name}`);
    return i;
  };
  const [id, name, time, lat, lon, wind, status] = [
    "SID", "NAME", "ISO_TIME", "USA_LAT", "USA_LON", "USA_WIND", "USA_STATUS",
  ].map(column) as [number, number, number, number, number, number, number];
  return (line) => {
    const fields = line.split(",");
    const timeMs = Date.parse(`${fields[time]?.replace(" ", "T")}Z`);
    if (!fields[lat]?.trim() || Number.isNaN(timeMs)) return null;
    return {
      id: fields[id]!,
      name: fields[name]!,
      timeMs,
      lat: Number(fields[lat]),
      lon: Number(fields[lon]),
      wind: fields[wind]!.trim() ? Number(fields[wind]) : null,
      status: fields[status]!.trim(),
    };
  };
}

/** "JOAN:MIRIAM", which took a new name in another ocean, is Joan-Miriam. */
export function recordName(name: string): string {
  if (/^(UNNAMED|NOT_NAMED|)$/.test(name.trim())) return UNNAMED_STORM;
  return name
    .trim()
    .toLowerCase()
    .replace(/:/g, "-")
    .replace(/(^|[^\p{L}])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
}

type Place = { step: number; lat: number; lon: number; wind: number };

/** Every six hours, without what came before and after the tropical storm. Null for one that stayed weak. */
function placesOf(rows: readonly StormRow[]): Place[] | null {
  const regular = rows
    .filter(({ timeMs }) => timeMs % STORM_RECORD_STEP_MS === 0)
    .sort((a, b) => a.timeMs - b.timeMs);
  const isTropical = regular.map(({ status }) => !NOT_TROPICAL.has(status));
  const kept = regular.slice(isTropical.indexOf(true), isTropical.lastIndexOf(true) + 1);
  if (!isTropical.includes(true)) return null;
  const places: Place[] = [];
  for (const { timeMs, lat, lon, wind } of kept) {
    const step = timeMs / STORM_RECORD_STEP_MS;
    const before = places[places.length - 1];
    const to: Place = { step, lat: Math.round(lat * 10), lon: Math.round(lon * 10), wind: wind ?? before?.wind ?? 25 };
    if (before) {
      if (step === before.step) continue;
      to.lon -= 3600 * Math.round((to.lon - before.lon) / 3600);
      // A few storms have gaps.
      const gap = step - before.step;
      const between = (key: "lat" | "lon" | "wind", i: number): number =>
        Math.round(before[key] + ((to[key] - before[key]) * i) / gap);
      for (let i = 1; i < gap; i++) {
        places.push({ step: before.step + i, lat: between("lat", i), lon: between("lon", i), wind: between("wind", i) });
      }
    }
    places.push(to);
  }
  return places.some(({ wind }) => wind >= LEAST_PEAK_KT) ? places : null;
}

/** The file that `src/core/stormRecord.ts` reads, before it is zipped. */
export function encodeStormRecord(rows: Iterable<StormRow>): Uint8Array {
  const byId = new Map<string, StormRow[]>();
  for (const row of rows) {
    const storm = byId.get(row.id);
    if (storm) storm.push(row);
    else byId.set(row.id, [row]);
  }
  const storms = [...byId.values()]
    .map((of) => ({ name: recordName(of[0]!.name), places: placesOf(of) }))
    .flatMap(({ name, places }) => (places ? [{ name, places }] : []))
    .filter(({ places }) => places[0]!.step * STORM_RECORD_STEP_MS < STORM_RECORD_UNTIL_MS)
    .sort((a, b) => a.places[0]!.step - b.places[0]!.step);
  const header: StormRecordHeader = {
    storms: storms.map(({ name, places }) => {
      const [{ step, lat, lon }] = places as [Place];
      return [name, step, places.length, lat, lon];
    }),
  };
  const steps = (key: "lat" | "lon"): number[] =>
    storms.flatMap(({ places }) => places.map((place, i) => place[key] - places[Math.max(0, i - 1)]![key]));
  const [north, east] = [steps("lat"), steps("lon")];
  if ([...north, ...east].some((step) => Math.abs(step) > 127)) {
    throw new Error("A storm moves too far in six hours");
  }
  const winds = storms.flatMap(({ places }) => places.map(({ wind }) => wind));
  return Buffer.concat([
    Buffer.from(`${JSON.stringify(header)}\n`),
    Buffer.from(Int8Array.from(north).buffer),
    Buffer.from(Int8Array.from(east).buffer),
    Buffer.from(Uint8Array.from(winds)),
  ]);
}
