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

import { describe, expect, it } from "vitest";
import { ALL_CONFIG_PARTS, takeParts } from "./configParts";
import { defaultLibrationConfigV2 } from "./librationConfig";
import {
  USER_PRESETS_LOCAL_STORAGE_KEY,
  addNewUserPresets,
  addUserPreset,
  loadUserPresets,
  saveUserPresets,
} from "./userPresetsPersistence";

function storageWith(stored?: unknown): Storage {
  const items = new Map<string, string>();
  if (stored !== undefined) {
    items.set(USER_PRESETS_LOCAL_STORAGE_KEY, JSON.stringify(stored));
  }
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as unknown as Storage;
}

const look = takeParts(defaultLibrationConfigV2(), ["map", "layers"]);

describe("userPresetsPersistence", () => {
  it("reads back what was saved", () => {
    const storage = storageWith();
    const presets = addUserPreset([], "Wall", look);
    expect(saveUserPresets(storage, presets)).toBe(true);
    expect(loadUserPresets(storage)).toEqual(presets);
  });

  it("gives a second preset of the same name a number", () => {
    const two = addUserPreset(addUserPreset([], "Wall", look), "Wall", look);
    expect(addUserPreset(two, "Wall", look).map(({ name }) => name)).toEqual([
      "Wall",
      "Wall (2)",
      "Wall (3)",
    ]);
  });

  it("reads the whole documents that version 1 stored, as presets with every part", () => {
    const snapshot = { ...defaultLibrationConfigV2(), layers: { grid: false } };
    const [preset] = loadUserPresets(
      storageWith({ version: 1, presets: [{ id: "a", name: "Old", snapshot }] }),
    );
    expect(preset).toMatchObject({ id: "a", name: "Old", parts: ALL_CONFIG_PARTS });
    const { scene } = preset!.settings as { scene: { layers: { id: string; enabled: boolean }[] } };
    expect(scene.layers.find((row) => row.id === "grid")?.enabled).toBe(false);
  });

  it("leaves out what it cannot read", () => {
    expect(loadUserPresets(null)).toEqual([]);
    expect(loadUserPresets(storageWith())).toEqual([]);
    expect(loadUserPresets(storageWith({ version: 3, presets: [] }))).toEqual([]);
    expect(
      loadUserPresets(
        storageWith({
          version: 2,
          presets: [{ id: "a", name: "Bad", parts: ["map"] }, { id: "b", name: "Good", ...look }],
        }),
      ).map(({ name }) => name),
    ).toEqual(["Good"]);
    const broken = { getItem: () => "not-json" } as unknown as Storage;
    expect(loadUserPresets(broken)).toEqual([]);
  });

  it("adds presets from a file once, and keeps both when only the name is the same", () => {
    const mine = addUserPreset([], "Wall", look);
    expect(addNewUserPresets(mine, [{ name: "Wall", ...look }])).toBe(mine);
    const other = { name: "Wall", ...takeParts(defaultLibrationConfigV2(), ["layers"]) };
    const both = addNewUserPresets(mine, [other]);
    expect(both.map(({ name }) => name)).toEqual(["Wall", "Wall (2)"]);
    expect(addNewUserPresets(both, [other])).toBe(both);
  });

  it("says when the browser did not store them", () => {
    const full = {
      setItem: () => {
        throw new Error("quota");
      },
    } as unknown as Storage;
    expect(saveUserPresets(full, [])).toBe(false);
    expect(saveUserPresets(null, [])).toBe(false);
  });
});
