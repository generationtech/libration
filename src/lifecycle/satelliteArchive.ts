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
 * The orbits of satellites around now, one archive per group, from CelesTrak. It has no orbits of earlier times.
 *
 * The groups are read as CSV: since July 2026 new objects have numbers that the two-line format cannot hold.
 */

import { json2satrec, type OMMJsonObject } from "satellite.js";
import {
  HUBBLE_CATALOGUE_NUMBER,
  type SatelliteOrbit,
} from "../core/satellites";
import { SATELLITE_GROUP_IDS, type SatelliteGroupId } from "../core/satellitesPresentation";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSource } from "./productTimeArchive";

const HOUR_MS = 3_600_000;
/** Further from now than this no orbit is good. */
const KNOWN_FOR_MS = 15 * 24 * HOUR_MS;

const QUERIES: Record<SatelliteGroupId, string> = {
  // With the ships that are docked there.
  tiangong: "GROUP=stations",
  hubble: `CATNR=${HUBBLE_CATALOGUE_NUMBER}`,
  bright: "GROUP=visual",
  navigation: "GROUP=gnss",
  weather: "GROUP=weather",
  amateur: "GROUP=amateur",
};

export const SATELLITE_SOURCE_IDS = Object.fromEntries(
  SATELLITE_GROUP_IDS.map((id) => [id, `celestrak.satellites.${id}`]),
) as Readonly<Record<SatelliteGroupId, string>>;

export type SatelliteOrbits = Readonly<{
  orbits: readonly SatelliteOrbit[];
  origin: "archive" | "fixture";
}>;

export function satelliteOrbitsUrl(group: SatelliteGroupId): string {
  return `https://celestrak.org/NORAD/elements/gp.php?${QUERIES[group]}&FORMAT=CSV`;
}

export function satelliteArchiveSource(
  group: SatelliteGroupId,
  fetchFn: LiveHttpFetchFn,
): ArchiveSource<SatelliteOrbits> {
  return {
    retain: 1,
    holdMs: 0,
    minGapMs: 1000,
    // It is always the newest that is asked for, so the one slot never settles.
    settleMs: Infinity,
    refreshMs: 6 * HOUR_MS,
    plan({ utcMs }, wallMs) {
      if (utcMs < wallMs - KNOWN_FOR_MS) return { none: "before" };
      if (utcMs > wallMs + KNOWN_FOR_MS) return { none: "future" };
      return { slots: [{ key: "newest", fromMs: 0, toMs: Number.MAX_SAFE_INTEGER }] };
    },
    async load(_slot, signal) {
      const response = await fetchFn(satelliteOrbitsUrl(group), { signal });
      if (!response.ok) throw new Error(`CelesTrak answered ${response.status}`);
      const orbits = readSatelliteOrbits(await response.text());
      if (orbits.length === 0) throw new Error("CelesTrak gave no orbits");
      return { orbits, origin: "archive" };
    },
  };
}

/** Reads a table with a line of column names. Lines that hold no orbit are left out. */
export function readSatelliteOrbits(csv: string): SatelliteOrbit[] {
  const [head = "", ...lines] = csv.trim().split(/\r?\n/);
  const columns = head.split(",");
  return lines.flatMap((line) => {
    const values = line.split(",");
    const record = Object.fromEntries(columns.map((column, i) => [column, values[i] ?? ""]));
    const orbit = readOrbit(record as unknown as OMMJsonObject);
    return orbit === null ? [] : [orbit];
  });
}

function readOrbit(record: OMMJsonObject): SatelliteOrbit | null {
  const { NORAD_CAT_ID, OBJECT_NAME, EPOCH, MEAN_MOTION } = record;
  const measuredAtMs = Date.parse(`${EPOCH}Z`);
  const periodMs = (24 * HOUR_MS) / Number(MEAN_MOTION);
  if (!NORAD_CAT_ID || !OBJECT_NAME || !Number.isFinite(measuredAtMs) || !(periodMs > 0)) return null;
  if (!Number.isFinite(periodMs)) return null;
  const satrec = json2satrec(record);
  return Number(satrec.error) === 0
    ? { id: String(NORAD_CAT_ID), catalogueName: OBJECT_NAME, measuredAtMs, periodMs, satrec }
    : null;
}
