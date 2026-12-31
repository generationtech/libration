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
 * Volcanoes erupting at the time shown, now or in the past, from NASA's list of natural events (EONET).
 *
 * The list is asked for by the day an event began, so what went on at a past time cannot be asked for: the
 * whole list is read once. The present needs only the events still open, which is a far smaller request.
 */

import type { VolcanicEruption } from "../core/volcanicEruptions";
import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import { VOLCANOES_SOURCE_ID } from "./dynamicPointFeaturesSourceCatalog";
import type { DynamicPointFeature } from "./dynamicSnapshotTypes";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSlot, ArchiveSource } from "./productTimeArchive";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const LIST_URL = "https://eonet.gsfc.nasa.gov/api/v3/events";
const FIRST_DAY = "1980-01-01";
const TIMEOUT_MS = 60_000;

export function volcanoArchiveSource(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn; nowMs?: () => number }> = {},
): ArchiveSource<PreparedPointFeaturesView> {
  const nowMs = deps.nowMs ?? Date.now;
  return {
    retain: 2,
    // Few eruptions begin or end within a month, so either list can stand in while the other loads.
    holdMs: 30 * DAY_MS,
    minGapMs: 1_000,
    settleMs: 0,
    refreshMs: HOUR_MS,
    plan({ utcMs }, wallMs) {
      const firstMs = Date.parse(FIRST_DAY);
      if (utcMs < firstMs) return { none: "before" };
      if (utcMs > wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) return { none: "future" };
      const todayMs = Math.floor(wallMs / DAY_MS) * DAY_MS;
      const today = new Date(todayMs).toISOString().slice(0, 10);
      return {
        slots: [
          utcMs < todayMs
            ? { key: `all:${today}`, fromMs: firstMs, toMs: todayMs }
            : {
                key: `open:${today}`,
                fromMs: todayMs,
                toMs: todayMs + DAY_MS + LIVE_PRODUCT_TIME_TOLERANCE_MS,
              },
        ],
      };
    },
    async load(slot, signal) {
      const result = await fetchLiveHttpBytes({
        url: volcanoListUrl(slot),
        // The service calls its JSON a news feed.
        acceptContentTypes: ["application/json", "application/rss+xml"],
        signal,
        timeoutMs: TIMEOUT_MS,
        ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
      });
      if (!result.ok) throw new Error(result.error);
      const features = eruptionFeatures(JSON.parse(new TextDecoder().decode(result.bytes)));
      if (features.length === 0) throw new Error("the list has no eruptions");
      const acquiredAtMs = nowMs();
      return {
        sourceId: VOLCANOES_SOURCE_ID,
        versionId: `volcanoes-${slot.key}-${acquiredAtMs}`,
        features,
        validTimeMs: Math.min(acquiredAtMs, slot.toMs),
        acquiredAtMs,
        freshness: "ready",
        origin: "archive",
      };
    },
  };
}

export function volcanoListUrl({ key }: ArchiveSlot): string {
  const [which, today] = key.split(":");
  return which === "open"
    ? `${LIST_URL}?category=volcanoes&status=open`
    : `${LIST_URL}?category=volcanoes&status=all&start=${FIRST_DAY}&end=${today}`;
}

/** Reads the list. Events without a place or a day are left out. */
export function eruptionFeatures(list: unknown): DynamicPointFeature[] {
  const { events } = record(list);
  if (!Array.isArray(events)) throw new Error("not a list of events");
  return events.flatMap((raw: unknown): DynamicPointFeature[] => {
    const { id, title, closed, sources, geometry } = record(raw);
    const { date, coordinates } = record(Array.isArray(geometry) ? geometry[0] : null);
    const place = middle(coordinates);
    const startMs = Date.parse(String(date));
    if (typeof id !== "string" || typeof title !== "string" || !place || Number.isNaN(startMs)) {
      return [];
    }
    const closedMs = typeof closed === "string" ? Date.parse(closed) : NaN;
    return [
      {
        id,
        ...place,
        validTimeMs: startMs,
        properties: {
          volcanoId: volcanoNumber(sources) ?? id,
          name: volcanoName(title),
          // The day it was closed is the last one it counts for.
          endMs: Number.isNaN(closedMs) ? null : Math.max(closedMs, startMs) + DAY_MS,
        },
      },
    ];
  });
}

const eruptionsByView = new WeakMap<PreparedPointFeaturesView, readonly VolcanicEruption[]>();

/** The eruptions a view holds. Read every frame, so they are worked out once. */
export function eruptionsOfView(view: PreparedPointFeaturesView): readonly VolcanicEruption[] {
  const known = eruptionsByView.get(view);
  if (known !== undefined) return known;
  const eruptions = view.features.map(eruptionOfFeature);
  eruptionsByView.set(view, eruptions);
  return eruptions;
}

function eruptionOfFeature({
  lonDeg,
  latDeg,
  validTimeMs,
  properties,
}: DynamicPointFeature): VolcanicEruption {
  const { volcanoId, name, endMs } = properties ?? {};
  return {
    lonDeg,
    latDeg,
    volcanoId: String(volcanoId),
    name: String(name),
    startMs: validTimeMs ?? 0,
    endMs: typeof endMs === "number" ? endMs : null,
  };
}

/** "Etna Volcano, Italy, May 2016" is Etna. */
export function volcanoName(title: string): string {
  const plain = title
    .replace(/&#0*39;|&apos;/g, "’")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  const name = plain
    .split(",")[0]!
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/(?: Submarine)? Volcano$/, "")
    .trim();
  return name || plain;
}

/** The number a volcano has in the Smithsonian's catalogue, from the address of its page there. */
function volcanoNumber(sources: unknown): string | null {
  for (const source of Array.isArray(sources) ? sources : []) {
    const number = /[?&]vn=(\d+)/.exec(String(record(source).url))?.[1];
    if (number) return number;
  }
  return null;
}

/** The place of a point, or the middle of the small box around an area. */
function middle(coordinates: unknown): { lonDeg: number; latDeg: number } | null {
  const points: number[][] = [];
  const collect = (part: unknown): void => {
    if (!Array.isArray(part)) return;
    if (typeof part[0] === "number") points.push(part as number[]);
    else part.forEach(collect);
  };
  collect(coordinates);
  const between = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2;
  const lonDeg = between(points.map(([lon]) => lon ?? NaN));
  const latDeg = between(points.map(([, lat]) => lat ?? NaN));
  return Math.abs(lonDeg) <= 180 && Math.abs(latDeg) <= 90 ? { lonDeg, latDeg } : null;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
