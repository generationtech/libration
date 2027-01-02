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
 * Follows the shown time through a provider's archive while it is away from the present.
 *
 * Time is cut into slots, one request each. A timer reads the shown time and loads what it needs,
 * one request at a time; frames only read what is already held.
 */

import type {
  DynamicAcquisitionIntervalHandle,
  DynamicAcquisitionTimerHooks,
} from "./dynamicAcquisitionTypes";

const TICK_MS = 250;
const RETRY_AFTER_MS = 30_000;

/** The shown instant and how fast it moves, in seconds a second. Zero while held. */
export type FollowedTime = Readonly<{ utcMs: number; speed: number }>;

export type ArchiveSlot = Readonly<{
  key: string;
  fromMs: number;
  toMs: number;
  /** Shown rather than a slot of the same span that is not. */
  isDetailed?: true;
}>;

/** Slots to hold, most wanted first; the first contains the instant. */
export type ArchivePlan =
  | Readonly<{ slots: readonly ArchiveSlot[] }>
  | Readonly<{ none: "before" | "missing" | "future" | "fast" }>;

export type ArchiveStatus =
  | "shown"
  | "loading"
  | "error"
  /** The provider has nothing for this time. */
  | "missing"
  /** The time is before the archive begins. */
  | "before"
  /** The time is further ahead than anything is known. */
  | "future"
  /** Playback is too fast for what is shown to be followed. */
  | "fast";

export type ArchiveSource<View> = Readonly<{
  plan: (time: FollowedTime, wallMs: number) => ArchivePlan;
  /** Null when the provider has nothing for the slot. Rejects when it could not be read. */
  load: (slot: ArchiveSlot, signal: AbortSignal) => Promise<View | null>;
  /** Releases what a view holds. */
  discard?: (view: View) => void;
  /** Slots kept in memory. */
  retain: number;
  /** How far outside its slot a view may stand in while the right one loads. */
  holdMs: number;
  /** Least time between the starts of two requests. */
  minGapMs: number;
  /** A slot read sooner than this after its end may still be filling, and is read again... */
  settleMs: number;
  /** ...this long after. */
  refreshMs: number;
}>;

export type ProductTimeArchive<View> = {
  /** Starts following, or stops when given null. What is held stays held. */
  follow: (readTime: (() => FollowedTime) | null) => void;
  isFollowing: () => boolean;
  viewAt: (utcMs: number, wallMs: number) => View | null;
  statusAt: (utcMs: number, wallMs: number) => ArchiveStatus;
  dispose: () => void;
};

type Held<View> = { slot: ArchiveSlot; view: View | null; loadedAtMs: number };

/** Cuts time into slots of one length, and lists the one at `utcMs` and any `ahead` of it. */
export function regularSlots(
  utcMs: number,
  lengthMs: number,
  ahead: number,
  keyPrefix = "",
): ArchiveSlot[] {
  const first = Math.floor(utcMs / lengthMs);
  return Array.from({ length: ahead + 1 }, (_, i) => ({
    key: `${keyPrefix}${lengthMs}:${first + i}`,
    fromMs: (first + i) * lengthMs,
    toMs: (first + i + 1) * lengthMs,
  }));
}

export function createProductTimeArchive<View>(
  source: ArchiveSource<View>,
  hooks: DynamicAcquisitionTimerHooks = {},
): ProductTimeArchive<View> {
  const nowMs = hooks.nowMs ?? Date.now;
  const setIntervalFn = hooks.setIntervalFn ?? ((fn: () => void, ms: number) => setInterval(fn, ms));
  const clearIntervalFn =
    hooks.clearIntervalFn ??
    ((id: DynamicAcquisitionIntervalHandle) => clearInterval(id as ReturnType<typeof setInterval>));

  const held = new Map<string, Held<View>>();
  const failedAtMs = new Map<string, number>();
  let readTime: (() => FollowedTime) | null = null;
  let timer: DynamicAcquisitionIntervalHandle | null = null;
  let loading: { slot: ArchiveSlot; abort: AbortController } | null = null;
  let speed = 0;
  let lastStartMs = -Infinity;
  let lastFirstKey: string | null = null;

  const needsLoad = (slot: ArchiveSlot, now: number): boolean => {
    const failed = failedAtMs.get(slot.key);
    if (failed !== undefined && now - failed < RETRY_AFTER_MS) return false;
    const entry = held.get(slot.key);
    return (
      entry === undefined ||
      (entry.loadedAtMs < slot.toMs + source.settleMs && now - entry.loadedAtMs >= source.refreshMs)
    );
  };

  /** Drops the slots furthest from the shown time, never one that is wanted. */
  const trim = (utcMs: number, wanted: readonly ArchiveSlot[]): void => {
    const spare = [...held.values()]
      .filter(({ slot }) => !wanted.some(({ key }) => key === slot.key))
      .sort((a, b) => distance(b.slot, utcMs) - distance(a.slot, utcMs));
    for (const { slot, view } of spare.slice(0, Math.max(0, held.size - source.retain))) {
      held.delete(slot.key);
      if (view !== null) source.discard?.(view);
    }
  };

  const start = (slot: ArchiveSlot, now: number): void => {
    const abort = new AbortController();
    const request = { slot, abort };
    loading = request;
    lastStartMs = now;
    source
      .load(slot, abort.signal)
      .then(
        (view) => {
          if (abort.signal.aborted) {
            if (view !== null) source.discard?.(view);
            return;
          }
          const previous = held.get(slot.key)?.view ?? null;
          failedAtMs.delete(slot.key);
          held.set(slot.key, { slot, view, loadedAtMs: nowMs() });
          if (previous !== null) source.discard?.(previous);
        },
        () => {
          if (!abort.signal.aborted) failedAtMs.set(slot.key, nowMs());
        },
      )
      .finally(() => {
        if (loading === request) loading = null;
      });
  };

  const tick = (): void => {
    if (readTime === null) return;
    const time = readTime();
    const now = nowMs();
    speed = time.speed;
    const plan = source.plan(time, now);
    const wanted = "slots" in plan ? plan.slots : [];
    // While time plays a late view is still the best there is, so it may finish. Otherwise a source
    // that takes longer than its slots last would never show anything.
    const mayBeLate = (slot: ArchiveSlot): boolean =>
      wanted.length > 0 && Math.abs(speed) > 1 && distance(slot, time.utcMs) <= source.holdMs;
    if (
      loading !== null &&
      !wanted.some(({ key }) => key === loading?.slot.key) &&
      !mayBeLate(loading.slot)
    ) {
      loading.abort.abort();
      loading = null;
    }
    trim(time.utcMs, wanted);
    // While the time is dragged the slot keeps changing; ask only once it holds still.
    const settled = wanted[0]?.key === lastFirstKey;
    lastFirstKey = wanted[0]?.key ?? null;
    if (loading !== null || !settled || now - lastStartMs < source.minGapMs) return;
    const next = wanted.find((slot) => needsLoad(slot, now));
    if (next !== undefined) start(next, now);
  };

  const stop = (): void => {
    if (timer !== null) clearIntervalFn(timer);
    timer = null;
    readTime = null;
    lastFirstKey = null;
    loading?.abort.abort();
    loading = null;
  };

  const heldAt = (utcMs: number): Held<View> | null => {
    let best: Held<View> | null = null;
    for (const entry of held.values()) {
      if (best === null || isCloser(entry, best, utcMs)) best = entry;
    }
    return best;
  };

  return {
    follow(next) {
      if (next === null) {
        stop();
        return;
      }
      readTime = next;
      if (timer === null) timer = setIntervalFn(tick, TICK_MS);
    },
    isFollowing: () => readTime !== null,
    viewAt(utcMs, wallMs) {
      if ("none" in source.plan({ utcMs, speed }, wallMs)) return null;
      const entry = heldAt(utcMs);
      return entry !== null && distance(entry.slot, utcMs) <= source.holdMs ? entry.view : null;
    },
    statusAt(utcMs, wallMs) {
      const plan = source.plan({ utcMs, speed }, wallMs);
      if ("none" in plan) return plan.none;
      const entry = heldAt(utcMs);
      if (entry !== null && distance(entry.slot, utcMs) === 0) {
        return entry.view === null ? "missing" : "shown";
      }
      return plan.slots.some(({ key }, i) => i === 0 && failedAtMs.has(key)) ? "error" : "loading";
    },
    dispose() {
      stop();
      for (const { view } of held.values()) if (view !== null) source.discard?.(view);
      held.clear();
      failedAtMs.clear();
    },
  };
}

/** Zero inside the slot. */
function distance({ fromMs, toMs }: ArchiveSlot, utcMs: number): number {
  return utcMs < fromMs ? fromMs - utcMs : utcMs >= toMs ? utcMs - toMs + 1 : 0;
}

/** The nearer slot; of two that both hold the instant, the shorter; of the same span, the detailed. */
function isCloser<View>(a: Held<View>, b: Held<View>, utcMs: number): boolean {
  const byDistance = distance(a.slot, utcMs) - distance(b.slot, utcMs);
  if (byDistance !== 0) return byDistance < 0;
  const byLength = a.slot.toMs - a.slot.fromMs - (b.slot.toMs - b.slot.fromMs);
  return byLength !== 0 ? byLength < 0 : a.slot.isDetailed === true && !b.slot.isDetailed;
}
