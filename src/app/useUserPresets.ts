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

import { useEffect, useMemo, useState, type RefObject } from "react";
import {
  applyParts,
  takeParts,
  type ConfigPartId,
  type PartialConfig,
} from "../config/v2/configParts";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import type { NamedParts } from "../config/v2/settingsFile";
import {
  addNewUserPresets,
  addUserPreset,
  USER_PRESETS_LOCAL_STORAGE_KEY,
  loadUserPresets,
  saveUserPresets,
  type UserPreset,
} from "../config/v2/userPresetsPersistence";

export type UserPresetsUi = {
  presets: readonly UserPreset[];
  /** What was just replaced or deleted, while it can still be put back. */
  lastLoss: string | null;
  /** False when the browser could not store the last change, which then lasts only until reload. */
  stored: boolean;
  /** Changes settings; undone like any other change. */
  use: (apply: (draft: LibrationConfigV2) => void) => void;
  useSaved: (preset: PartialConfig) => void;
  save: (name: string, parts: readonly ConfigPartId[]) => void;
  /** Adds presets from a file and says how many were new. */
  add: (incoming: readonly NamedParts[]) => number;
  /** Puts the current settings into a preset, for the parts it already holds. */
  update: (id: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  restore: () => void;
};

type List = {
  presets: readonly UserPreset[];
  stored: boolean;
  lost: { what: string; before: readonly UserPreset[] } | null;
};

/** The saved presets and everything that can be done with them. */
export function useUserPresets(
  storage: Storage | null,
  workingV2Ref: RefObject<LibrationConfigV2>,
  updateConfig: UserPresetsUi["use"],
): UserPresetsUi {
  const [list, setList] = useState<List>(() => ({
    presets: loadUserPresets(storage),
    stored: true,
    lost: null,
  }));

  // Another open page has changed them.
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === USER_PRESETS_LOCAL_STORAGE_KEY) {
        setList({ presets: loadUserPresets(storage), stored: true, lost: null });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storage]);

  return useMemo(() => {
    const { presets, stored, lost } = list;
    const change = (next: readonly UserPreset[], what?: string) =>
      setList({
        presets: next,
        stored: saveUserPresets(storage, next),
        lost: what === undefined ? null : { what, before: presets },
      });
    const replace = (id: string, edit: (preset: UserPreset) => UserPreset) =>
      presets.map((preset) => (preset.id === id ? edit(preset) : preset));
    const nameOf = (id: string) => presets.find((preset) => preset.id === id)?.name ?? "";
    return {
      presets,
      lastLoss: lost?.what ?? null,
      stored,
      use: updateConfig,
      useSaved: (preset) => updateConfig((draft) => applyParts(draft, preset)),
      save: (name, parts) =>
        change(addUserPreset(presets, name, takeParts(workingV2Ref.current, parts))),
      add: (incoming) => {
        const next = addNewUserPresets(presets, incoming);
        if (next !== presets) {
          change(next);
        }
        return next.length - presets.length;
      },
      update: (id) =>
        change(
          replace(id, (preset) => ({
            ...preset,
            ...takeParts(workingV2Ref.current, preset.parts),
          })),
          `“${nameOf(id)}” updated.`,
        ),
      rename: (id, name) => change(replace(id, (preset) => ({ ...preset, name }))),
      remove: (id) =>
        change(
          presets.filter((preset) => preset.id !== id),
          `“${nameOf(id)}” deleted.`,
        ),
      restore: () => {
        if (lost) {
          change(lost.before);
        }
      },
    };
  }, [list, storage, updateConfig, workingV2Ref]);
}
