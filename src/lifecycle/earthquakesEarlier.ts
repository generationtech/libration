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
 * Earthquakes older than the last day, from the USGS catalogue.
 *
 * A slot holds what happened before it began, so the day it covers never changes what it holds.
 * The last day itself comes from the live feed, or at past times from `earthquakeArchive.ts`.
 */

import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import type { DynamicPointFeature, DynamicSourceId } from "./dynamicSnapshotTypes";
import { earthquakeArchiveSource } from "./earthquakeArchive";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSource } from "./productTimeArchive";

const DAY_MS = 86_400_000;

export const EARTHQUAKES_WEEK_SOURCE_ID: DynamicSourceId = "usgs-earthquakes-week-v1";
export const EARTHQUAKES_MONTH_SOURCE_ID: DynamicSourceId = "usgs-earthquakes-month-v1";

/** The smallest magnitude read for what is older than a week; there are some 10,000 a month below it. */
export const EARTHQUAKES_MONTH_MIN_MAGNITUDE = 2.5;

/** What must be followed to show earthquakes of up to this age, the nearest in time first. */
export function earlierEarthquakeSources(maxAgeMs: number): readonly DynamicSourceId[] {
  if (maxAgeMs <= DAY_MS) return [];
  return maxAgeMs <= 7 * DAY_MS
    ? [EARTHQUAKES_WEEK_SOURCE_ID]
    : [EARTHQUAKES_WEEK_SOURCE_ID, EARTHQUAKES_MONTH_SOURCE_ID];
}

export function earlierEarthquakesSource(
  sourceId: DynamicSourceId,
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn; nowMs?: () => number }> = {},
): ArchiveSource<PreparedPointFeaturesView> {
  const isMonth = sourceId === EARTHQUAKES_MONTH_SOURCE_ID;
  return {
    ...earthquakeArchiveSource({
      ...deps,
      earlier: isMonth
        ? { days: 30, minMagnitude: EARTHQUAKES_MONTH_MIN_MAGNITUDE }
        : { days: 7, minMagnitude: null },
    }),
    retain: 4,
    // Magnitudes and places are still corrected for some days, but seldom by much.
    settleMs: DAY_MS,
    refreshMs: 6 * 60 * 60_000,
  };
}

/**
 * Adds earlier earthquakes to recent ones. Where both reach, the recent ones are right: an
 * earthquake may since have been withdrawn, or be listed under another id.
 */
export function joinEarlierEarthquakes(
  recent: readonly DynamicPointFeature[],
  earlier: readonly DynamicPointFeature[],
): readonly DynamicPointFeature[] {
  if (earlier.length === 0) return recent;
  const ids = new Set(recent.map(({ id }) => id));
  const reachesBackToMs = recent.reduce(
    (oldest, { validTimeMs = Infinity }) => Math.min(oldest, validTimeMs),
    Infinity,
  );
  return [
    ...recent,
    ...earlier.filter(
      ({ id, validTimeMs }) =>
        validTimeMs !== undefined && validTimeMs < reachesBackToMs && !ids.has(id),
    ),
  ];
}
