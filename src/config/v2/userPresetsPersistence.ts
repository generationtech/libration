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
 * The presets a person has saved, each holding some parts of a configuration (ADR 0051).
 * Kept under their own storage key, apart from the working document.
 */
import { ALL_CONFIG_PARTS, revivePartialConfig, takeParts, type PartialConfig } from "./configParts";
import type { NamedParts } from "./settingsFile";
import { reviveLibrationConfigV2FromUnknown } from "./workingV2Persistence";

/** The `v1` is part of the name; the version of what is stored is inside. */
export const USER_PRESETS_LOCAL_STORAGE_KEY = "libration.userPresets.v1";

export type UserPreset = PartialConfig & {
  readonly id: string;
  readonly name: string;
};

const STORED_VERSION = 2;

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function newPresetId(): string {
  // `randomUUID` exists only on a secure origin, and the app is also served over plain HTTP.
  return globalThis.crypto?.randomUUID?.() ??
    `preset-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Version 1 presets held a whole document. */
function reviveWholeDocument(snapshot: unknown): PartialConfig | null {
  const config = reviveLibrationConfigV2FromUnknown(snapshot);
  return config && takeParts(config, ALL_CONFIG_PARTS);
}

function revivePreset(raw: unknown, version: unknown): UserPreset | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  const { id, name } = raw;
  if (typeof id !== "string" || id.length === 0 || typeof name !== "string") {
    return null;
  }
  const partial = version === 1 ? reviveWholeDocument(raw.snapshot) : revivePartialConfig(raw);
  return partial && { id, name, ...partial };
}

/** Presets that cannot be read are left out. */
export function loadUserPresets(storage: Storage | null): UserPreset[] {
  let stored: unknown;
  try {
    stored = JSON.parse(storage?.getItem(USER_PRESETS_LOCAL_STORAGE_KEY) ?? "null");
  } catch {
    return [];
  }
  if (!isPlainObject(stored) || !Array.isArray(stored.presets)) {
    return [];
  }
  const { version, presets } = stored;
  if (version !== 1 && version !== STORED_VERSION) {
    return [];
  }
  return presets.map((raw) => revivePreset(raw, version)).filter((p) => p !== null);
}

/** Returns false when the browser would not keep them. */
export function saveUserPresets(storage: Storage | null, presets: readonly UserPreset[]): boolean {
  try {
    storage?.setItem(
      USER_PRESETS_LOCAL_STORAGE_KEY,
      JSON.stringify({ version: STORED_VERSION, presets }),
    );
    return storage !== null;
  } catch {
    return false;
  }
}

/** `name`, or `name (2)` and so on when a preset already has it. */
function freeName(name: string, presets: readonly UserPreset[]): string {
  const taken = new Set(presets.map((preset) => preset.name));
  let free = name;
  for (let n = 2; taken.has(free); n += 1) {
    free = `${name} (${n})`;
  }
  return free;
}

export function addUserPreset(
  presets: readonly UserPreset[],
  name: string,
  partial: PartialConfig,
): UserPreset[] {
  const { parts, settings } = partial;
  return [...presets, { id: newPresetId(), name: freeName(name, presets), parts, settings }];
}

/** Adds presets from a file, except those already here, even if a number was added to the name. */
export function addNewUserPresets(
  presets: readonly UserPreset[],
  incoming: readonly NamedParts[],
): readonly UserPreset[] {
  const contentOf = ({ parts, settings }: PartialConfig) => JSON.stringify([parts, settings]);
  const isHere = (all: readonly UserPreset[], preset: NamedParts) =>
    all.some(
      (known) =>
        known.name.replace(/ \(\d+\)$/, "") === preset.name.replace(/ \(\d+\)$/, "") &&
        contentOf(known) === contentOf(preset),
    );
  return incoming.reduce<readonly UserPreset[]>(
    (all, preset) => (isHere(all, preset) ? all : addUserPreset(all, preset.name, preset)),
    presets,
  );
}
