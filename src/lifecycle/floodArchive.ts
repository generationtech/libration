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
 * Floods at the time shown, now or back to 1985, from the list of GDACS, the disaster alert system of the
 * United Nations and the European Commission.
 *
 * A request gives every flood that went on in a span of days, so one list serves ten of them.
 */

import { FLOOD_ALERTS, type Flood, type FloodAlert } from "../core/floods";
import { LIVE_PRODUCT_TIME_TOLERANCE_MS } from "../core/liveProductTimePolicy";
import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import { FLOODS_SOURCE_ID } from "./dynamicPointFeaturesSourceCatalog";
import type { DynamicPointFeature } from "./dynamicSnapshotTypes";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSlot, ArchiveSource } from "./productTimeArchive";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const GDACS_ORIGIN = "https://www.gdacs.org/";
const LIST_URL = `${GDACS_ORIGIN}gdacsapi/api/events/geteventlist/SEARCH`;
const FIRST_MS = Date.UTC(1985, 0, 1);
const SLOT_MS = 10 * DAY_MS;
/** In seconds a second: a slot then lasts ten of them, which is enough to load the next. */
const TOO_FAST = 86_400;
/** The list says a flood goes on for some days before its last day catches up. */
const SETTLE_MS = 7 * DAY_MS;
/** What the service gives at once. */
const PAGE_LENGTH = 100;
const MOST_PAGES = 5;
const TIMEOUT_MS = 45_000;

export function floodArchiveSource(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn; nowMs?: () => number }> = {},
): ArchiveSource<PreparedPointFeaturesView> {
  const nowMs = deps.nowMs ?? Date.now;
  return {
    retain: 4,
    holdMs: SLOT_MS,
    minGapMs: 1_000,
    settleMs: SETTLE_MS,
    refreshMs: HOUR_MS,
    plan({ utcMs, speed }, wallMs) {
      if (utcMs < FIRST_MS) return { none: "before" };
      if (utcMs > wallMs + LIVE_PRODUCT_TIME_TOLERANCE_MS) return { none: "future" };
      if (Math.abs(speed) > TOO_FAST) return { none: "fast" };
      const todayMs = Math.floor(wallMs / DAY_MS) * DAY_MS;
      const live: ArchiveSlot = {
        key: `live:${todayMs}`,
        fromMs: todayMs,
        toMs: todayMs + DAY_MS + LIVE_PRODUCT_TIME_TOLERANCE_MS,
      };
      if (utcMs >= todayMs) return { slots: [live] };
      const first = Math.floor(utcMs / SLOT_MS);
      const slots = [first, ...(speed === 0 ? [] : [first + Math.sign(speed)])]
        .map((n) => ({ fromMs: n * SLOT_MS, toMs: Math.min((n + 1) * SLOT_MS, todayMs) }))
        .filter(({ fromMs, toMs }) => fromMs < toMs)
        .map(({ fromMs, toMs }) => ({ key: `${fromMs}:${toMs}`, fromMs, toMs }));
      return { slots };
    },
    async load(slot, signal) {
      const features: DynamicPointFeature[] = [];
      for (let page = 1; page <= MOST_PAGES; page++) {
        const result = await fetchLiveHttpBytes({
          url: floodListUrl(slot, page),
          acceptContentTypes: ["application/json"],
          signal,
          timeoutMs: TIMEOUT_MS,
          ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
        });
        // It has no flood in these days, or no more of them.
        if (!result.ok && result.status === 204) break;
        if (!result.ok) throw new Error(result.error);
        const list: unknown = JSON.parse(new TextDecoder().decode(result.bytes));
        features.push(...floodFeatures(list));
        if ((record(list).features as unknown[]).length < PAGE_LENGTH) break;
      }
      const acquiredAtMs = nowMs();
      return {
        sourceId: FLOODS_SOURCE_ID,
        versionId: `floods-${slot.key}-${acquiredAtMs}`,
        features,
        validTimeMs: Math.min(acquiredAtMs, slot.toMs),
        acquiredAtMs,
        freshness: "ready",
        origin: "archive",
      };
    },
  };
}

const day = (utcMs: number): string => new Date(utcMs).toISOString().slice(0, 10);

/** The floods that went on in the slot. */
export function floodListUrl({ key, fromMs, toMs }: ArchiveSlot, page = 1): string {
  // One that goes on now may have been brought up to date some days ago.
  const sinceMs = key.startsWith("live:") ? fromMs - SETTLE_MS : fromMs;
  return `${LIST_URL}?eventlist=FL&alertlevel=Green;Orange;Red&fromDate=${day(sinceMs)}&toDate=${day(toMs)}&pagenumber=${page}`;
}

/** Reads the list. A flood without a place or a day is left out. */
export function floodFeatures(list: unknown): DynamicPointFeature[] {
  const { features } = record(list);
  if (!Array.isArray(features)) throw new Error("not a list of floods");
  return features.flatMap((feature: unknown): DynamicPointFeature[] => {
    const { geometry, properties } = record(feature);
    const of = record(properties);
    const [lonDeg, latDeg] = coordinatesOf(geometry);
    const firstDayMs = dayOf(of.fromdate);
    const lastDayMs = dayOf(of.todate);
    const placed = Math.abs(lonDeg) <= 180 && Math.abs(latDeg) <= 90;
    if (of.eventtype !== "FL" || !placed || firstDayMs === null) {
      return [];
    }
    const goesOn = String(of.iscurrent) === "true" || lastDayMs === null;
    const page = String(record(of.url).report);
    return [
      {
        id: `gdacs-${String(of.eventid)}`,
        lonDeg,
        latDeg,
        validTimeMs: firstDayMs,
        properties: {
          countries: countriesOf(of.country),
          alert: alertOf(of.alertlevel),
          // Its last day counts in full.
          endMs: goesOn ? null : Math.max(lastDayMs, firstDayMs) + DAY_MS,
          // The address comes from the answer, so it is held to the same service.
          page: page.startsWith(GDACS_ORIGIN) ? page : null,
        },
      },
    ];
  });
}

function coordinatesOf(geometry: unknown): [number, number] {
  const { coordinates } = record(geometry);
  const [lonDeg, latDeg] = Array.isArray(coordinates) ? (coordinates as unknown[]) : [];
  return [
    typeof lonDeg === "number" ? lonDeg : NaN,
    typeof latDeg === "number" ? latDeg : NaN,
  ];
}

/** The start of a day such as "2026-12-28T01:00:00", whose hour means nothing. */
function dayOf(text: unknown): number | null {
  const ms = Date.parse(`${String(text).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

/** Older ones are in capitals. */
function alertOf(level: unknown): FloodAlert {
  const alert = String(level).toLowerCase();
  return FLOOD_ALERTS.find((known) => known === alert) ?? "green";
}

/** From "Cambodia,  Laos", with the odd space. */
function countriesOf(country: unknown): string[] {
  const names = String(country ?? "")
    .split(",")
    .map((name) => name.replace(/\s+/g, " ").trim());
  return [...new Set(names.filter(Boolean))];
}

const floodsByView = new WeakMap<PreparedPointFeaturesView, readonly Flood[]>();

/** The floods a view holds. Read every frame, so they are worked out once. */
export function floodsOfView(view: PreparedPointFeaturesView): readonly Flood[] {
  const known = floodsByView.get(view);
  if (known !== undefined) return known;
  const floods = view.features.map(
    ({ id, lonDeg, latDeg, validTimeMs = 0, properties }): Flood => ({
      ...(properties as Pick<Flood, "countries" | "alert" | "endMs" | "page">),
      id,
      lonDeg,
      latDeg,
      startMs: validTimeMs,
    }),
  );
  floodsByView.set(view, floods);
  return floods;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
