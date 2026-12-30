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

/** What the clocks on a time zone map read, and where they differ. */

import { NO_AREA, type TimeZoneMap, type TimeZoneMapLine } from "./timeZoneMap";
import { knownUtcOffsetHours } from "./timeZoneOffset";

/** For every area of a map its UTC offsets, in hours: several where it is disputed, none where not known. */
export type AreaOffsets = readonly (readonly number[])[];

const QUARTER_HOUR_MS = 900_000;

/** Reads the offsets at any time. Gives the same array again for as long as nothing in it changes. */
export function createAreaOffsetsReader(): (map: TimeZoneMap, utcMs: number) => AreaOffsets {
  let last: { map: TimeZoneMap; quarter: number; offsets: AreaOffsets; key: string } | null = null;
  return (map, utcMs) => {
    // Clocks are only ever changed on a quarter hour of UTC.
    const quarter = Math.floor(utcMs / QUARTER_HOUR_MS);
    if (last?.map !== map || last.quarter !== quarter) {
      const offsets = readOffsets(map, utcMs);
      const key = JSON.stringify(offsets);
      last =
        last?.map === map && last.key === key ? { ...last, quarter } : { map, quarter, offsets, key };
    }
    return last.offsets;
  };
}

function readOffsets(map: TimeZoneMap, utcMs: number): AreaOffsets {
  const byZone = new Map<string, number | null>();
  const zoneOffset = (zone: string): number | null => {
    let offset = byZone.get(zone);
    if (offset === undefined) {
      offset = knownUtcOffsetHours(utcMs, zone);
      byZone.set(zone, offset);
    }
    return offset;
  };
  return map.areas.map((area) => {
    if ("seaOffsetHours" in area) {
      return [area.seaOffsetHours];
    }
    const offsets = area.zones.map(zoneOffset).filter((offset) => offset !== null);
    return [...new Set(offsets)].sort((a, b) => a - b);
  });
}

/** The lines between two places whose clocks are known and not the same. */
export function linesWhereClocksDiffer(
  map: TimeZoneMap,
  offsets: AreaOffsets,
): TimeZoneMapLine[] {
  return linesBetweenDifferent(map, offsets);
}

/** The lines between two areas that both have values, and not the same ones. */
export function linesBetweenDifferent(
  map: TimeZoneMap,
  valuesByArea: readonly (readonly number[])[],
): TimeZoneMapLine[] {
  const keys = valuesByArea.map((values) => values.join());
  return map.lines.filter(
    ({ left, right }) =>
      left !== NO_AREA && right !== NO_AREA && keys[left] && keys[right] && keys[left] !== keys[right],
  );
}

export function isAtSea(map: TimeZoneMap, area: number): boolean {
  const kind = map.areas[area];
  return kind !== undefined && "seaOffsetHours" in kind;
}
