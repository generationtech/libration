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
 * Undo and redo for settings (ADR 0050).
 *
 * A step remembers each setting a change touched, with its value before and after, rather than the
 * whole document. Undoing one therefore leaves alone anything changed since by other means, such as
 * the demo start time that event playback moves. The steps last as long as the page.
 */

import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import { setSetting, settingChanges, type SettingChange } from "../config/v2/settingChanges";

type Step = { changes: SettingChange[]; key: string; atMs: number };

export type ConfigHistory = { done: Step[]; undone: Step[] };

const MAX_STEPS = 100;

/** A slider or a color picker commits many values in one gesture; they are one step. */
const SAME_GESTURE_MS = 1000;

/**
 * Not settings but what is being shown: the time belongs to the timeline (ADR 0044), and the Sky
 * panel opens with its own button.
 */
const NOT_UNDOABLE = ["meta", "data.mode", "data.demoTime", "chrome.layout.skyPanelVisible"];

export function createConfigHistory(): ConfigHistory {
  return { done: [], undone: [] };
}

/** Forgets every step. */
export function clearConfigHistory(history: ConfigHistory): void {
  history.done = [];
  history.undone = [];
}

/** Remembers what turned `before` into `after`, and forgets the steps that had been undone. */
export function recordConfigChange(
  history: ConfigHistory,
  before: LibrationConfigV2,
  after: LibrationConfigV2,
  nowMs: number,
): void {
  const changes = settingChanges(before, after, NOT_UNDOABLE);
  if (changes.length === 0) {
    return;
  }
  history.undone = [];
  const key = changes.map(({ path }) => path.join(".")).join("\n");
  const last = history.done[history.done.length - 1];
  if (last && last.key === key && nowMs - last.atMs < SAME_GESTURE_MS) {
    last.changes = last.changes.map((change, i) => ({ ...change, after: changes[i]!.after }));
    last.atMs = nowMs;
    return;
  }
  history.done.push({ changes, key, atMs: nowMs });
  if (history.done.length > MAX_STEPS) {
    history.done.shift();
  }
}

/** Takes the last step back in `draft`. */
export function undoConfigChange(history: ConfigHistory, draft: LibrationConfigV2): void {
  const step = history.done.pop();
  if (step) {
    history.undone.push({ ...step, atMs: 0 });
    for (const { path, before } of step.changes) {
      setSetting(draft, path, before);
    }
  }
}

/** Puts the last step taken back into `draft` again. */
export function redoConfigChange(history: ConfigHistory, draft: LibrationConfigV2): void {
  const step = history.undone.pop();
  if (step) {
    history.done.push(step);
    for (const { path, after } of step.changes) {
      setSetting(draft, path, after);
    }
  }
}
