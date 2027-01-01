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
 * The paths that ECMWF's ensemble forecast gives to storms, for the time shown, now or in the past.
 *
 * The open data keeps a file of storm tracks for every forecast, made twice a day for fifteen days ahead. Its
 * name has changed over the years, so it is looked up first.
 */

import { usefulRuns, type StormRuns } from "../core/stormRuns";
import { decodeStormTracks } from "./bufrStormTracks";
import type { DynamicSourceId } from "./dynamicSnapshotTypes";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSource } from "./productTimeArchive";
import { STORMS_AHEAD_MS } from "./tropicalStormArchive";

export const STORM_RUNS_SOURCE_ID: DynamicSourceId = "ecmwf-storm-runs-v1";

const HOUR_MS = 3_600_000;
const EVERY_MS = 12 * HOUR_MS;
/** From the start of a forecast until its tracks are published. */
const DELAY_MS = 8 * HOUR_MS;
const FIRST_MS = Date.UTC(2023, 7, 1);
/** In seconds a second: a forecast would stand for less than a few seconds. */
const TOO_FAST = 7_200;
const FAR_MS = Date.UTC(2200, 0, 1);
const TIMEOUT_MS = 45_000;
const KEPT = 6;
/** A copy of ECMWF's open data that Google keeps. */
const BUCKET = "ecmwf-open-data";
const LIST_URL = `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o`;
const FILES_URL = `https://storage.googleapis.com/${BUCKET}/`;

export function stormRunArchiveSource(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn }> = {},
): ArchiveSource<StormRuns> {
  const known = new Map<number, StormRuns>();

  const read = async (url: string, type: string, signal: AbortSignal): Promise<Uint8Array> => {
    const result = await fetchLiveHttpBytes({
      url,
      acceptContentTypes: [type],
      signal,
      timeoutMs: TIMEOUT_MS,
      ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
    });
    if (!result.ok) throw new Error(result.error);
    return result.bytes;
  };

  /** Null when the forecast is not there. */
  const runsFrom = async (startMs: number, signal: AbortSignal): Promise<StormRuns | null> => {
    const held = known.get(startMs);
    if (held) return held;
    const list = await read(stormRunListUrl(startMs), "application/json", signal);
    const name = stormRunFile(JSON.parse(new TextDecoder().decode(list)));
    if (name === null) return null;
    const runs = usefulRuns(
      decodeStormTracks(await read(FILES_URL + name, "application/octet-stream", signal), startMs),
    );
    known.set(startMs, runs);
    for (const oldest of known.keys()) {
      if (known.size <= KEPT) break;
      known.delete(oldest);
    }
    return runs;
  };

  return {
    retain: 4,
    holdMs: EVERY_MS,
    minGapMs: 1_000,
    settleMs: 0,
    refreshMs: 30 * 60_000,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_MS + DELAY_MS) return { none: "before" };
      if (utcMs > wallMs + STORMS_AHEAD_MS) return { none: "future" };
      const newestMs = newestStartMs(wallMs);
      const startMs = Math.min(newestMs, newestStartMs(utcMs));
      if (startMs < newestMs && Math.abs(speed) > TOO_FAST) return { none: "fast" };
      return {
        slots: [
          {
            key: `${startMs === newestMs ? "live" : "then"}:${startMs}`,
            fromMs: startMs + DELAY_MS,
            toMs: startMs === newestMs ? FAR_MS : startMs + DELAY_MS + EVERY_MS,
          },
        ],
      };
    },
    async load({ fromMs }, signal) {
      const startMs = fromMs - DELAY_MS;
      // One that is late or was never kept is stood in for by the one before.
      return (await runsFrom(startMs, signal)) ?? (await runsFrom(startMs - EVERY_MS, signal));
    },
  };
}

/** The start of the newest forecast that is out by then. */
function newestStartMs(utcMs: number): number {
  return Math.floor((utcMs - DELAY_MS) / EVERY_MS) * EVERY_MS;
}

export function stormRunListUrl(startMs: number): string {
  const iso = new Date(startMs).toISOString();
  const folder = `${iso.slice(0, 10).replace(/-/g, "")}/${iso.slice(11, 13)}z/`;
  const query = new URLSearchParams({
    prefix: folder,
    matchGlob: `${folder}**-enfo-tf.bufr`,
    fields: "items(name)",
  });
  return `${LIST_URL}?${query.toString()}`;
}

/** The file among those listed that has the tracks of ECMWF's own physical model, for the longest time. */
export function stormRunFile(list: unknown): string | null {
  const items = (list as { items?: unknown } | null)?.items;
  const names = (Array.isArray(items) ? items : [])
    .map((item) => String((item as { name?: unknown } | null)?.name))
    .filter((name) => !name.includes("/aifs") && /\d{14}-\d+h-enfo-tf\.bufr$/.test(name));
  const hours = (name: string): number => Number(/-(\d+)h-enfo/.exec(name)?.[1]);
  return names.sort((a, b) => hours(b) - hours(a))[0] ?? null;
}
