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
 * The parts of a configuration that a preset or a settings file can hold (ADR 0051).
 *
 * A part is a set of paths into the document. Settings taken from a document keep its shape and
 * leave out every other part, so what was not chosen is not stored at all.
 */

import { defaultLibrationConfigV2, type LibrationConfigV2 } from "./librationConfig";
import { reviveLibrationConfigV2FromUnknown } from "./workingV2Persistence";

export type ConfigPartId =
  | "map"
  | "layers"
  | "instrument"
  | "pinLabels"
  | "pins"
  | "place"
  | "playback";

type ConfigPart = {
  id: ConfigPartId;
  label: string;
  /** The first one is always present in a document; the others may not be. */
  paths: readonly string[];
};

export const CONFIG_PARTS: readonly ConfigPart[] = [
  {
    id: "map",
    label: "Map and light",
    paths: [
      "scene.baseMap",
      "scene.projectionId",
      "scene.viewMode",
      "scene.illumination",
      "scene.overlayReadability",
    ],
  },
  {
    id: "layers",
    label: "Layers",
    paths: [
      "scene.layers",
      "scene.orderingMode",
      "scene.eclipseCircumstances",
      "scene.eclipseAlignment",
      "scene.eclipseInfo",
      "scene.metadata",
    ],
  },
  { id: "instrument", label: "Instrument and fonts", paths: ["chrome.layout"] },
  { id: "pinLabels", label: "Pin style", paths: ["pins.presentation"] },
  { id: "pins", label: "Pins", paths: ["pins.reference", "pins.custom", "pins.routes"] },
  { id: "place", label: "City and time zone", paths: ["chrome.displayTime", "geography"] },
  { id: "playback", label: "Demo time and playback", paths: ["data"] },
];

/** The parts that decide how things look, and say nothing about the person or the place. */
export const LOOK_PARTS: readonly ConfigPartId[] = ["map", "layers", "instrument", "pinLabels"];

export const ALL_CONFIG_PARTS: readonly ConfigPartId[] = CONFIG_PARTS.map((part) => part.id);

type Json = Record<string, unknown>;

/** Some of a configuration: a document that holds only `parts`. */
export type PartialConfig = {
  readonly parts: readonly ConfigPartId[];
  readonly settings: Readonly<Json>;
};

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function read(root: Json, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((at, key) => (isObject(at) ? at[key] : undefined), root);
}

function write(root: Json, path: string, value: unknown): void {
  const keys = path.split(".");
  const last = keys.pop()!;
  let at = root;
  for (const key of keys) {
    at = (at[key] ??= {}) as Json;
  }
  if (value === undefined) {
    delete at[last];
  } else {
    at[last] = structuredClone(value);
  }
}

function pathsOf(parts: readonly ConfigPartId[]): string[] {
  return CONFIG_PARTS.filter((part) => parts.includes(part.id)).flatMap((part) => part.paths);
}

export function partLabels(parts: readonly ConfigPartId[]): string[] {
  return CONFIG_PARTS.filter((part) => parts.includes(part.id)).map((part) => part.label);
}

/** Whether the Sky panel is open is not a setting; it opens and closes with its own button. */
const SKY_PANEL_OPEN = "chrome.layout.skyPanelVisible";

export function takeParts(
  config: LibrationConfigV2,
  parts: readonly ConfigPartId[],
): PartialConfig {
  const settings: Json = {};
  for (const path of pathsOf(parts)) {
    const value = read(config as unknown as Json, path);
    if (value !== undefined) {
      write(settings, path, value);
    }
  }
  if (parts.includes("instrument")) {
    write(settings, SKY_PANEL_OPEN, undefined);
  }
  return { parts: ALL_CONFIG_PARTS.filter((id) => parts.includes(id)), settings };
}

/** Replaces the parts of `draft` that `partial` holds and leaves the others alone. */
export function applyParts(draft: LibrationConfigV2, partial: PartialConfig): void {
  const document = draft as unknown as Json;
  const skyPanelOpen = draft.chrome.layout.skyPanelVisible;
  for (const path of pathsOf(partial.parts)) {
    write(document, path, read(partial.settings, path));
  }
  draft.chrome.layout.skyPanelVisible = skyPanelOpen;
}

/**
 * Checks settings from storage or a file one part at a time, so that a part that cannot be read
 * does not take the others with it. Null when none can.
 */
export function revivePartialConfig(raw: unknown): PartialConfig | null {
  if (!isObject(raw) || !Array.isArray(raw.parts) || !isObject(raw.settings)) {
    return null;
  }
  const { parts: listed, settings } = raw;
  const merged = defaultLibrationConfigV2();
  const parts = CONFIG_PARTS.filter(({ id, paths }) => {
    if (!listed.includes(id) || read(settings, paths[0]!) === undefined) {
      return false;
    }
    const candidate = defaultLibrationConfigV2();
    applyParts(candidate, { parts: [id], settings });
    const revived = reviveLibrationConfigV2FromUnknown(candidate);
    if (revived === null) {
      return false;
    }
    applyParts(merged, takeParts(revived, [id]));
    return true;
  }).map(({ id }) => id);
  return parts.length === 0 ? null : takeParts(merged, parts);
}
