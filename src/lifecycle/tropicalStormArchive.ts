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
 * Tropical storms at the time shown, now or in the past, from the bulletins that GDACS collects.
 *
 * GDACS, the disaster alert system of the United Nations and the European Commission, has every storm as an
 * event and each of its bulletins as an episode of that. The last episode has the whole track; the episode of
 * the time shown has the forecast as it stood then. For times before GDACS, and for time that runs fast, there
 * is the record that comes with the app, which has the tracks alone.
 */

import { STORM_RECORD_FROM_MS, STORM_RECORD_UNTIL_MS, type StormRecord } from "../core/stormRecord";
import { unwrapPath, type Storm, type StormFix, type StormReach } from "../core/tropicalStorms";
import type { DynamicSourceId } from "./dynamicSnapshotTypes";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { ArchiveSlot, ArchiveSource } from "./productTimeArchive";

export const TROPICAL_STORMS_SOURCE_ID: DynamicSourceId = "gdacs-tropical-storms-v1";

export type TropicalStormsView = Readonly<{
  storms: readonly Storm[];
  /** When the list was read. */
  readAtMs: number;
  /** Whether they are from the record that comes with the app, and not from GDACS. */
  isRecord: boolean;
}>;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const API_URL = "https://www.gdacs.org/gdacsapi/api";
/** The first year with tracks at GDACS. */
const FIRST_MS = Date.UTC(2013, 0, 1);
/** Bulletins come every six hours. */
const SLOT_MS = 6 * HOUR_MS;
/** When time runs fast, only the tracks are read, for many days at once. */
const FAST_SLOT_MS = 10 * DAY_MS;
/** Likewise from the record, where a long slot costs nothing. */
const RECORD_SLOT_MS = 90 * DAY_MS;
/** In seconds a second: half an hour, and half a day. */
const FAST = 1_800;
const TOO_FAST = 43_200;
/** How far ahead of now a forecast reaches. */
export const STORMS_AHEAD_MS = 10 * DAY_MS;
/** The end of what is read for the present: a later reading always ends nearer. */
const FAR_MS = Date.UTC(2200, 0, 1);
/** A storm without a bulletin for this long is over. */
const SILENT_MS = DAY_MS;
const TIMEOUT_MS = 45_000;
const TIMELINES_KEPT = 60;
const MS_PER_KNOT = 0.514444;

export function tropicalStormArchiveSource(
  deps: Readonly<{
    fetchFn?: LiveHttpFetchFn;
    nowMs?: () => number;
    /** The bundled record of past storms. Without it there is nothing before GDACS. */
    loadRecord?: () => Promise<StormRecord>;
  }> = {},
): ArchiveSource<TropicalStormsView> {
  const nowMs = deps.nowMs ?? Date.now;
  /** By event and episode, which do not change once made. The least recently used goes first. */
  const timelines = new Map<string, Timeline>();

  const read = async (url: string, signal: AbortSignal): Promise<unknown> => {
    const result = await fetchLiveHttpBytes({
      url,
      acceptContentTypes: ["application/json"],
      signal,
      timeoutMs: TIMEOUT_MS,
      ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
    });
    if (result.ok) return JSON.parse(new TextDecoder().decode(result.bytes));
    // It has nothing to say.
    if (result.status === 204) return null;
    throw new Error(result.error);
  };

  const timelineOf = async (
    eventId: number,
    episodeId: number,
    signal: AbortSignal,
  ): Promise<Timeline> => {
    const key = `${eventId}:${episodeId}`;
    const known = timelines.get(key);
    timelines.delete(key);
    const timeline =
      known ??
      readTimeline(await read(timelineUrl(await read(episodeUrl(eventId, episodeId), signal)), signal));
    timelines.set(key, timeline);
    for (const oldest of timelines.keys()) {
      if (timelines.size <= TIMELINES_KEPT) break;
      timelines.delete(oldest);
    }
    return timeline;
  };

  /** Null when it cannot be read, so that one storm does not hide the others. */
  const stormOf = async (
    event: StormEvent,
    slot: ArchiveSlot,
    signal: AbortSignal,
  ): Promise<Storm | null> => {
    const { eventId, lastEpisodeId, name } = event;
    try {
      const { track, forecast, episodeIds } = await timelineOf(eventId, lastEpisodeId, signal);
      if (track.length === 0) return null;
      const lastMs = track[track.length - 1]!.timeMs;
      const storm = { id: `gdacs-${eventId}`, name, track, isOver: nowMs() - lastMs > SILENT_MS };
      const kind = slotKind(slot);
      if (kind === "fast") return { ...storm, forecast: [], issuedMs: null };
      if (kind === "live") return { ...storm, forecast, issuedMs: lastMs };
      const bulletin = track.reduce((last, { timeMs }, i) => (timeMs <= slot.fromMs ? i : last), -1);
      const then = await timelineOf(eventId, episodeIds[bulletin] ?? NaN, signal).catch(() => null);
      return {
        ...storm,
        forecast: then?.forecast ?? [],
        issuedMs: then ? track[bulletin]!.timeMs : null,
      };
    } catch (error) {
      if (signal.aborted) throw error;
      return null;
    }
  };

  return {
    retain: 6,
    holdMs: 2 * SLOT_MS,
    minGapMs: 1_000,
    // The last bulletins of a time can come in late.
    settleMs: 12 * HOUR_MS,
    refreshMs: 30 * 60_000,
    plan({ utcMs, speed }, wallMs) {
      const pace = Math.abs(speed);
      const isFast = pace > FAST;
      if (deps.loadRecord && utcMs < (isFast ? STORM_RECORD_UNTIL_MS : FIRST_MS)) {
        if (utcMs < STORM_RECORD_FROM_MS) return { none: "before" };
        const fromMs = Math.floor(utcMs / RECORD_SLOT_MS) * RECORD_SLOT_MS;
        return {
          slots: [0, ...(speed === 0 ? [] : [Math.sign(speed)])].map((n) => ({
            key: `record:${fromMs + n * RECORD_SLOT_MS}`,
            fromMs: fromMs + n * RECORD_SLOT_MS,
            toMs: fromMs + (n + 1) * RECORD_SLOT_MS,
          })),
        };
      }
      if (utcMs < FIRST_MS) return { none: "before" };
      if (utcMs > wallMs + STORMS_AHEAD_MS) return { none: "future" };
      const liveFromMs = Math.floor(wallMs / SLOT_MS) * SLOT_MS;
      if (utcMs >= liveFromMs) {
        return { slots: [{ key: `live:${liveFromMs}`, fromMs: liveFromMs, toMs: FAR_MS }] };
      }
      if (pace > TOO_FAST) return { none: "fast" };
      const lengthMs = isFast ? FAST_SLOT_MS : SLOT_MS;
      const first = Math.floor(utcMs / lengthMs);
      const slots = [first, ...(speed === 0 ? [] : [first + Math.sign(speed)])]
        .map((n) => ({ fromMs: n * lengthMs, toMs: Math.min((n + 1) * lengthMs, liveFromMs) }))
        .filter(({ fromMs, toMs }) => fromMs < toMs)
        .map(({ fromMs, toMs }) => ({
          key: `${isFast ? "fast" : "then"}:${fromMs}:${toMs}`,
          fromMs,
          toMs,
        }));
      return { slots };
    },
    async load(slot, signal) {
      const readAtMs = nowMs();
      if (slotKind(slot) === "record") {
        const record = await deps.loadRecord!();
        return { storms: record.stormsBetween(slot.fromMs, slot.toMs), readAtMs, isRecord: true };
      }
      const toMs = Math.min(slot.toMs, readAtMs);
      const events = readEvents(await read(stormListUrl(slot.fromMs - DAY_MS, toMs), signal));
      const storms = await Promise.all(events.map((event) => stormOf(event, slot, signal)));
      const known = storms.filter((storm) => storm !== null);
      if (events.length > 0 && known.length === 0) throw new Error("no storm could be read");
      const isLive = slotKind(slot) === "live";
      return { storms: known.filter(({ isOver }) => !isLive || !isOver), readAtMs, isRecord: false };
    },
  };
}

function slotKind({ key }: ArchiveSlot): string {
  return key.split(":")[0]!;
}

const day = (utcMs: number): string => new Date(utcMs).toISOString().slice(0, 10);

/** The storms that were there on any of the days. */
export function stormListUrl(fromMs: number, toMs: number): string {
  return `${API_URL}/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green;Orange;Red&fromdate=${day(fromMs)}&todate=${day(toMs + DAY_MS)}`;
}

function episodeUrl(eventId: number, episodeId: number): string {
  if (!Number.isFinite(episodeId)) throw new Error("no such bulletin");
  return `${API_URL}/events/getepisodedata?eventtype=TC&eventid=${eventId}&episodeid=${episodeId}`;
}

/** Where the track and forecast of an episode are. */
export function timelineUrl(episode: unknown): string {
  const { impacts } = record(record(episode).properties);
  for (const impact of Array.isArray(impacts) ? impacts : []) {
    const { timeline } = record(record(impact).resource);
    // The address comes from the answer, so it is held to the same service.
    if (typeof timeline === "string" && timeline.startsWith(`${API_URL}/`)) return timeline;
  }
  throw new Error("the bulletin has no track");
}

export type StormEvent = { eventId: number; lastEpisodeId: number; name: string };

export function readEvents(list: unknown): StormEvent[] {
  const { features } = record(list);
  return (Array.isArray(features) ? features : []).flatMap((feature: unknown): StormEvent[] => {
    const { eventid, episodeid, eventname } = record(record(feature).properties);
    const eventId = Number(eventid);
    const lastEpisodeId = Number(episodeid);
    if (!Number.isInteger(eventId) || !Number.isInteger(lastEpisodeId)) return [];
    return [{ eventId, lastEpisodeId, name: stormTitle(String(eventname ?? "")) }];
  });
}

/** "CHOI-WAN-26" is Choi-Wan. */
export function stormTitle(eventName: string): string {
  return eventName
    .trim()
    .replace(/-\d+$/, "")
    .toLowerCase()
    .replace(/(^|[^\p{L}])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
}

export type Timeline = {
  track: readonly StormFix[];
  /** The number of the bulletin of each place on the track. */
  episodeIds: readonly number[];
  forecast: readonly StormFix[];
};

export function readTimeline(timeline: unknown): Timeline {
  const { item } = record(record(timeline).channel);
  if (!Array.isArray(item)) throw new Error("not a track");
  const known = new Map<number, { fix: StormFix; episodeId: number }>();
  const forecast = new Map<number, StormFix>();
  for (const raw of item as unknown[]) {
    const fields = record(raw);
    const fix = readFix(fields);
    if (fix === null) continue;
    if (fields.actual === "True") {
      known.set(fix.timeMs, { fix, episodeId: Number(fields.advisory_number) });
    } else {
      forecast.set(fix.timeMs, fix);
    }
  }
  const byTime = (a: StormFix, b: StormFix): number => a.timeMs - b.timeMs;
  const sorted = [...known.values()].sort((a, b) => byTime(a.fix, b.fix));
  const track = unwrapPath(sorted.map(({ fix }) => fix));
  const last = track[track.length - 1];
  return {
    track,
    episodeIds: sorted.map(({ episodeId }) => episodeId),
    forecast: unwrapPath(
      [...forecast.values()].filter(({ timeMs }) => !last || timeMs > last.timeMs).sort(byTime),
      last?.lonDeg,
    ),
  };
}

function readFix(fields: Record<string, unknown>): StormFix | null {
  const timeMs = Date.parse(`${String(fields.advisory_datetime)} UTC`);
  const latDeg = Number.parseFloat(String(fields.latitude));
  const lonDeg = Number.parseFloat(String(fields.longitude));
  const windKt = Number.parseFloat(String(fields.wind_speed)) / MS_PER_KNOT;
  if (Number.isNaN(timeMs) || !(Math.abs(latDeg) <= 90) || !(Math.abs(lonDeg) <= 360)) return null;
  const pressureHpa = Number.parseFloat(String(fields.pressure));
  return {
    timeMs,
    latDeg,
    lonDeg,
    windKt: windKt > 0 ? windKt : 0,
    pressureHpa: pressureHpa > 800 ? pressureHpa : null,
    reach: readReach(fields),
  };
}

function readReach(fields: Record<string, unknown>): StormReach | null {
  const reach = [34, 50, 64].map((knots) =>
    ["ne", "se", "sw", "nw"].map(
      (quadrant) => Number.parseFloat(String(fields[`windrad_nm_${knots}kt_${quadrant}`])) || 0,
    ),
  );
  return reach.some((quadrants) => quadrants.some((nm) => nm > 0))
    ? (reach as unknown as StormReach)
    : null;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
