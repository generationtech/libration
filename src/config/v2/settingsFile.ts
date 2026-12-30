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
 * Settings and presets as a file (ADR 0051). Both are held in the form of a saved preset, so a
 * file is checked the same way as what the browser stored.
 */

import {
  ALL_CONFIG_PARTS,
  revivePartialConfig,
  takeParts,
  type PartialConfig,
} from "./configParts";
import type { LibrationConfigV2 } from "./librationConfig";

const FILE_VERSION = 1;

/** Far more than any real file; stops a wrong choice from being read whole. */
export const MAX_SETTINGS_FILE_BYTES = 5_000_000;

export type NamedParts = PartialConfig & { readonly name: string };

export type SettingsFile = {
  /** When it was saved; null when the file does not say. */
  savedAtMs: number | null;
  current: PartialConfig | null;
  presets: readonly NamedParts[];
};

type ReadResult = { ok: true; file: SettingsFile } | { ok: false; problem: string };

export function writeSettingsFile(
  content: { config?: LibrationConfigV2; presets: readonly NamedParts[] },
  nowMs: number,
): string {
  const { config, presets } = content;
  return JSON.stringify(
    {
      app: "libration",
      version: FILE_VERSION,
      savedAt: new Date(nowMs).toISOString(),
      ...(config ? { current: takeParts(config, ALL_CONFIG_PARTS) } : {}),
      presets: presets.map(({ name, parts, settings }) => ({ name, parts, settings })),
    },
    null,
    2,
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPreset(raw: unknown): NamedParts | null {
  const partial = revivePartialConfig(raw);
  const name = isObject(raw) && typeof raw.name === "string" ? raw.name.trim() : "";
  return partial && name !== "" ? { name, ...partial } : null;
}

export function readSettingsFile(text: string): ReadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  if (!isObject(raw) || raw.app !== "libration" || typeof raw.version !== "number") {
    return { ok: false, problem: "This is not a file saved by Libration." };
  }
  if (raw.version > FILE_VERSION) {
    return { ok: false, problem: "This file is from a newer version of Libration." };
  }
  const current = revivePartialConfig(raw.current);
  const presets = Array.isArray(raw.presets)
    ? raw.presets.map(readPreset).filter((preset) => preset !== null)
    : [];
  if (current === null && presets.length === 0) {
    return { ok: false, problem: "Nothing in this file could be read." };
  }
  const savedAtMs = typeof raw.savedAt === "string" ? Date.parse(raw.savedAt) : NaN;
  return {
    ok: true,
    file: { savedAtMs: Number.isNaN(savedAtMs) ? null : savedAtMs, current, presets },
  };
}

/** A name for a file, from words that a person chose. */
export function settingsFileName(words: string): string {
  const slug = words
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `libration-${slug || "preset"}.json`;
}
