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

/** Tells each alert once, and keeps what was told and the notices that are still up (ADR 0072). */

import {
  isQuietAt,
  loadAlertSettings,
  saveAlertSettings,
  type AlertSettings,
} from "../config/alertSettings";
import type { Alert } from "../core/alerts";

export const ALERTS_TOLD_LOCAL_STORAGE_KEY = "libration.alertsTold.v1";

export type AlertNotice = Alert & { readonly toldMs: number };

export type AlertWatchState = {
  readonly settings: AlertSettings;
  /** The latest first. */
  readonly notices: readonly AlertNotice[];
};

const MINUTE_MS = 60_000;
/** Longer than anything stays news. */
const KEEP_TOLD_MS = 60 * 24 * 60 * MINUTE_MS;

export class AlertWatch {
  private state: AlertWatchState;
  private told: ReadonlyMap<string, number>;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly storage: Storage | null,
    private readonly playSound: () => void,
  ) {
    this.state = { settings: loadAlertSettings(storage), notices: [] };
    this.told = loadTold(storage);
  }

  readonly getState = (): AlertWatchState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Notices of a kind that is switched off go away. */
  change(settings: AlertSettings): void {
    saveAlertSettings(this.storage, settings);
    this.set({ settings, notices: this.state.notices.filter(({ kind }) => settings[kind].on) });
  }

  close(key: string): void {
    this.set({ ...this.state, notices: this.state.notices.filter((notice) => notice.key !== key) });
  }

  /** Takes down what is over, and puts up what was not told before. */
  check(alerts: readonly Alert[], nowMs: number): void {
    const { settings, notices } = this.state;
    const showMs = settings.showMinutes * MINUTE_MS;
    const up = notices.filter(({ toldMs, endMs }) => nowMs < (endMs ?? toldMs + showMs));
    const fresh = alerts.filter(({ key, againAfterMs }) => {
      const toldMs = this.told.get(key);
      return toldMs === undefined || (againAfterMs !== null && nowMs - toldMs >= againAfterMs);
    });
    if (fresh.length === 0) {
      if (up.length < notices.length) this.set({ settings, notices: up });
      return;
    }
    const freshKeys = new Set(fresh.map(({ key }) => key));
    this.told = new Map([
      ...[...this.told].filter(([, toldMs]) => nowMs - toldMs < KEEP_TOLD_MS),
      ...fresh.map(({ key }) => [key, nowMs] as const),
    ]);
    saveTold(this.storage, this.told);
    this.set({
      settings,
      notices: [
        ...fresh.map((alert) => ({ ...alert, toldMs: nowMs })),
        ...up.filter(({ key }) => !freshKeys.has(key)),
      ],
    });
    const now = new Date(nowMs);
    if (settings.sound && !isQuietAt(settings, now.getHours() * 60 + now.getMinutes())) {
      this.playSound();
    }
  }

  private set(state: AlertWatchState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

function loadTold(storage: Storage | null): Map<string, number> {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(ALERTS_TOLD_LOCAL_STORAGE_KEY) ?? "{}");
    return new Map(
      Object.entries(raw ?? {}).filter((entry): entry is [string, number] =>
        Number.isFinite(entry[1]),
      ),
    );
  } catch {
    return new Map();
  }
}

function saveTold(storage: Storage | null, told: ReadonlyMap<string, number>): void {
  try {
    storage?.setItem(ALERTS_TOLD_LOCAL_STORAGE_KEY, JSON.stringify(Object.fromEntries(told)));
  } catch {
    // After a reload they are told again.
  }
}
