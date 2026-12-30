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
 * The ISS at other times. An orbit is only good for about two days either side of the elements it
 * was measured from, so each slot of time is given the elements archived nearest to its middle.
 */

import type { PreparedTracksView } from "./dynamicTracksMaterializer";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { ISS_ORBITAL_TRACK_SOURCE_ID } from "./dynamicTracksSourceCatalog";
import {
  ISS_ORBITAL_TRACK_SECONDARY_LIVE_FEED_URL,
  ISS_ORIGIN_PROPERTY,
  ISS_TLE_LIVE_PROVIDERS,
  createIssOrbitalTrackLiveHttpAcquisitionAdapter,
  issTleEpochUnixMs,
  tleLinesFromTrackProperties,
} from "./issOrbitalTrackAcquisition";
import { ISS_TLE_DEGRADED_MAX_AGE_MS } from "./issTrackProvenance";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";

const HOUR_MS = 3_600_000;
const LAUNCH_MS = Date.UTC(1998, 10, 20, 6, 40);
/** The newest elements may be half a day old, and serve two days from there. */
const AHEAD_MS = 30 * HOUR_MS;
/** Beyond this the ISS circles the map more than four times a second. */
const MAX_SPEED = 21_600;

const PROVIDER = ISS_TLE_LIVE_PROVIDERS.find(({ id }) => id === "wheretheiss-at")!;

const middleOf = ({ fromMs, toMs }: ArchiveSlot): number => (fromMs + toMs) / 2;

export function issArchiveUrl(slot: ArchiveSlot): string {
  return `${ISS_ORBITAL_TRACK_SECONDARY_LIVE_FEED_URL}&timestamp=${Math.round(middleOf(slot) / 1000)}`;
}

export function issArchiveSource(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn }> = {},
): ArchiveSource<PreparedTracksView> {
  return {
    retain: 64,
    holdMs: 24 * HOUR_MS,
    minGapMs: 1_000,
    // Newer elements for a recent slot appear over the following day.
    settleMs: 24 * HOUR_MS,
    refreshMs: HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < LAUNCH_MS) return { none: "before" };
      if (utcMs > wallMs + AHEAD_MS) return { none: "future" };
      const fast = Math.abs(speed);
      if (fast > MAX_SPEED) return { none: "fast" };
      return { slots: regularSlots(utcMs, (fast > 3_600 ? 24 : 6) * HOUR_MS, fast > 1 ? 1 : 0) };
    },
    async load(slot, signal) {
      const middleMs = middleOf(slot);
      const result = await createIssOrbitalTrackLiveHttpAcquisitionAdapter({
        providers: [{ ...PROVIDER, url: issArchiveUrl(slot) }],
        nowMs: () => middleMs,
        ...deps,
      }).acquire(signal);
      if (!result.ok) throw new Error(result.error);
      const { meta, body } = result.entry.record;
      if (body.kind !== "tracks") throw new Error("expected tracks");
      const tle = tleLinesFromTrackProperties(body.tracks[0]?.properties);
      const epochMs = tle && issTleEpochUnixMs(tle);
      const reachMs = ISS_TLE_DEGRADED_MAX_AGE_MS - (slot.toMs - slot.fromMs) / 2;
      if (epochMs === null || Math.abs(epochMs - middleMs) > reachMs) return null;
      return {
        sourceId: ISS_ORBITAL_TRACK_SOURCE_ID,
        versionId: `iss-archive-${slot.key}-${epochMs}`,
        tracks: body.tracks.map((track) => ({
          ...track,
          properties: { ...track.properties, [ISS_ORIGIN_PROPERTY]: "archive-tle" },
        })),
        validTimeMs: middleMs,
        ...(meta.attribution !== undefined ? { attribution: meta.attribution } : {}),
        ...(meta.licenseNote !== undefined ? { licenseNote: meta.licenseNote } : {}),
        freshness: "ready",
      };
    },
  };
}
