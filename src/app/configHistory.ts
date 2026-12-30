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

type Path = readonly (string | number)[];
type SettingChange = { path: Path; before: unknown; after: unknown };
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

function isContainer(value: unknown): value is Record<string | number, unknown> {
  return typeof value === "object" && value !== null;
}

function collectChanges(before: unknown, after: unknown, path: Path, out: SettingChange[]): void {
  if (Object.is(before, after) || NOT_UNDOABLE.includes(path.join("."))) {
    return;
  }
  const sameKind =
    isContainer(before) &&
    isContainer(after) &&
    Array.isArray(before) === Array.isArray(after) &&
    // Lists of another length are replaced whole: their entries no longer line up.
    (!Array.isArray(before) || before.length === (after as unknown as unknown[]).length);
  if (!sameKind) {
    out.push({ path, before, after });
    return;
  }
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    collectChanges(before[key], after[key], [...path, key], out);
  }
}

/** Remembers what turned `before` into `after`, and forgets the steps that had been undone. */
export function recordConfigChange(
  history: ConfigHistory,
  before: LibrationConfigV2,
  after: LibrationConfigV2,
  nowMs: number,
): void {
  const changes: SettingChange[] = [];
  collectChanges(before, after, [], changes);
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

function setAt(root: Record<string | number, unknown>, path: Path, value: unknown): void {
  let parent = root;
  for (const key of path.slice(0, -1)) {
    const next = parent[key];
    if (!isContainer(next)) {
      return;
    }
    parent = next;
  }
  const key = path[path.length - 1]!;
  if (value === undefined) {
    delete parent[key];
  } else {
    parent[key] = structuredClone(value);
  }
}

/** Takes the last step back in `draft`. */
export function undoConfigChange(history: ConfigHistory, draft: LibrationConfigV2): void {
  const step = history.done.pop();
  if (step) {
    history.undone.push({ ...step, atMs: 0 });
    for (const { path, before } of step.changes) {
      setAt(draft as unknown as Record<string, unknown>, path, before);
    }
  }
}

/** Puts the last step taken back into `draft` again. */
export function redoConfigChange(history: ConfigHistory, draft: LibrationConfigV2): void {
  const step = history.undone.pop();
  if (step) {
    history.done.push(step);
    for (const { path, after } of step.changes) {
      setAt(draft as unknown as Record<string, unknown>, path, after);
    }
  }
}
