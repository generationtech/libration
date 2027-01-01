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

/** Past earthquakes from the USGS catalogue, which answers in the same form as the live feed. */

import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import { USGS_EARTHQUAKES_SOURCE_ID } from "./dynamicPointFeaturesSourceCatalog";
import { createEarthquakesLiveHttpAcquisitionAdapter } from "./earthquakesAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { regularSlots, type ArchiveSlot, type ArchiveSource } from "./productTimeArchive";

const DAY_MS = 86_400_000;
const CATALOGUE_URL = "https://earthquake.usgs.gov/fdsnws/event/1/query";
const CATALOGUE_START_MS = Date.UTC(1900, 0, 1);

/** Faster playback asks for longer spans and only the larger events, to keep requests few. */
const TIERS = [
  { maxSpeed: 3_600, days: 1, minMagnitude: null },
  { maxSpeed: 86_400, days: 8, minMagnitude: 2.5 },
  { maxSpeed: Infinity, days: 32, minMagnitude: 4.5 },
] as const;

/** Asks for what happened in these days before each slot, in place of the slot itself. */
export type EarlierEarthquakes = Readonly<{ days: number; minMagnitude: number | null }>;

export function earthquakeArchiveUrl(
  { key, fromMs, toMs }: ArchiveSlot,
  earlier?: EarlierEarthquakes,
): string {
  const ofTier = TIERS.find(({ days }) => key.startsWith(`${days * DAY_MS}:`))?.minMagnitude;
  const minMagnitude = Math.max(ofTier ?? -Infinity, earlier?.minMagnitude ?? -Infinity);
  const query = new URLSearchParams({
    format: "geojson",
    orderby: "time",
    // An event stays on the map for up to a day.
    starttime: new Date(fromMs - (earlier?.days ?? 1) * DAY_MS).toISOString().slice(0, 19),
    endtime: new Date(earlier ? fromMs : toMs).toISOString().slice(0, 19),
  });
  if (Number.isFinite(minMagnitude)) query.set("minmagnitude", String(minMagnitude));
  return `${CATALOGUE_URL}?${query.toString()}`;
}

export function earthquakeArchiveSource(
  {
    earlier,
    ...deps
  }: Readonly<{
    fetchFn?: LiveHttpFetchFn;
    nowMs?: () => number;
    earlier?: EarlierEarthquakes;
  }> = {},
): ArchiveSource<PreparedPointFeaturesView> {
  return {
    retain: 8,
    holdMs: DAY_MS,
    minGapMs: 1_000,
    settleMs: 10 * 60_000,
    refreshMs: 5 * 60_000,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs > wallMs) return { none: "future" };
      if (utcMs < CATALOGUE_START_MS) return { none: "before" };
      const tier = TIERS.find(({ maxSpeed }) => Math.abs(speed) <= maxSpeed) ?? TIERS[0];
      const slots = regularSlots(utcMs, tier.days * DAY_MS, speed > 1 ? 1 : 0);
      return { slots: slots.filter(({ fromMs }) => fromMs <= wallMs) };
    },
    async load(slot, signal) {
      const result = await createEarthquakesLiveHttpAcquisitionAdapter({
        url: earthquakeArchiveUrl(slot, earlier),
        ...deps,
      }).acquire(signal);
      if (!result.ok) throw new Error(result.error);
      const { meta, body } = result.entry.record;
      if (body.kind !== "pointFeatures") throw new Error("expected point features");
      return {
        sourceId: USGS_EARTHQUAKES_SOURCE_ID,
        versionId: `earthquakes-archive-${slot.key}-${meta.acquiredAtMs}`,
        features: body.features,
        validTimeMs: meta.validTimeMs,
        acquiredAtMs: meta.acquiredAtMs,
        ...(meta.attribution !== undefined ? { attribution: meta.attribution } : {}),
        ...(meta.licenseNote !== undefined ? { licenseNote: meta.licenseNote } : {}),
        freshness: "ready",
        origin: "archive",
      };
    },
  };
}
