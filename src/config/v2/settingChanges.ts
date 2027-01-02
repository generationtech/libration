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

/** What a change did to the settings, as a list of single settings with their old and new values. */

import { plainDataEqual } from "../../core/plainDataEqual";
import type { LibrationConfigV2 } from "./librationConfig";

type Path = readonly (string | number)[];
export type SettingChange = { readonly path: Path; readonly before: unknown; readonly after: unknown };

function isContainer(value: unknown): value is Record<string | number, unknown> {
  return typeof value === "object" && value !== null;
}

function collect(
  before: unknown,
  after: unknown,
  path: Path,
  ignored: readonly string[],
  out: SettingChange[],
): void {
  if (Object.is(before, after) || ignored.includes(path.join("."))) {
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
    collect(before[key], after[key], [...path, key], ignored, out);
  }
}

/** Leaves out the settings at the paths in `ignored`, and all below them. */
export function settingChanges(
  before: LibrationConfigV2,
  after: LibrationConfigV2,
  ignored: readonly string[] = [],
): SettingChange[] {
  const out: SettingChange[] = [];
  collect(before, after, [], ignored, out);
  return out;
}

function parentOf(draft: LibrationConfigV2, path: Path): Record<string | number, unknown> | null {
  let parent = draft as unknown as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) {
    const next = parent[key];
    if (!isContainer(next)) {
      return null;
    }
    parent = next;
  }
  return parent;
}

/** Puts a value at a path, or takes the setting away when it is undefined. */
export function setSetting(draft: LibrationConfigV2, path: Path, value: unknown): void {
  const parent = parentOf(draft, path);
  const key = path[path.length - 1];
  if (parent === null || key === undefined) {
    return;
  }
  if (value === undefined) {
    delete parent[key];
  } else {
    parent[key] = structuredClone(value);
  }
}

/** Makes those of the changes in `draft` whose settings had the same value there as before. */
export function repeatChanges(draft: LibrationConfigV2, changes: readonly SettingChange[]): void {
  for (const { path, before, after } of changes) {
    const parent = parentOf(draft, path);
    if (parent && plainDataEqual(parent[path[path.length - 1]!], before)) {
      setSetting(draft, path, after);
    }
  }
}
