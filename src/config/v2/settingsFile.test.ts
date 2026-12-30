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
import { BUILT_IN_PRESETS } from "../builtInPresets";
import { ALL_CONFIG_PARTS, applyParts, takeParts } from "./configParts";
import { defaultLibrationConfigV2, normalizeLibrationConfig } from "./librationConfig";
import { readSettingsFile, settingsFileName, writeSettingsFile } from "./settingsFile";

const NOW = Date.UTC(2030, 5, 15, 12);
const config = defaultLibrationConfigV2();
BUILT_IN_PRESETS.find(({ id }) => id === "nightSky")!.apply(config);
const look = { name: "Wall", ...takeParts(config, ["map", "layers"]) };

function read(text: string) {
  const result = readSettingsFile(text);
  if (!result.ok) {
    throw new Error(result.problem);
  }
  return result.file;
}

const problem = (value: unknown) => {
  const result = readSettingsFile(typeof value === "string" ? value : JSON.stringify(value));
  return result.ok ? null : result.problem;
};

describe("settings files", () => {
  it("bring back the settings and presets that were saved", () => {
    const file = read(writeSettingsFile({ config, presets: [look] }, NOW));
    expect(file.savedAtMs).toBe(NOW);
    expect(file.presets).toEqual([look]);
    expect(file.current!.parts).toEqual(ALL_CONFIG_PARTS);
    const draft = defaultLibrationConfigV2();
    applyParts(draft, file.current!);
    expect(normalizeLibrationConfig(draft)).toEqual(normalizeLibrationConfig(config));
  });

  it("can hold one preset and nothing else", () => {
    const text = writeSettingsFile({ presets: [look] }, NOW);
    expect(read(text)).toMatchObject({ current: null, presets: [look] });
    expect(text).not.toContain("geography");
  });

  it("are read as far as they can be", () => {
    const raw = JSON.parse(writeSettingsFile({ config, presets: [look] }, NOW));
    raw.current = "damaged";
    raw.presets.push({ name: "", parts: ["map"] }, 4);
    delete raw.savedAt;
    expect(read(JSON.stringify(raw))).toEqual({ savedAtMs: null, current: null, presets: [look] });
  });

  it("say why they cannot be used", () => {
    const foreign = "This is not a file saved by Libration.";
    expect(problem("not json")).toBe(foreign);
    expect(problem([])).toBe(foreign);
    expect(problem({ app: "other", version: 1 })).toBe(foreign);
    expect(problem({ app: "libration", version: 2 })).toMatch(/newer version/);
    expect(problem({ app: "libration", version: 1 })).toMatch(/Nothing in this file/);
  });

  it("get a name any system accepts", () => {
    expect(settingsFileName("settings 2030-06-15")).toBe("libration-settings-2030-06-15.json");
    expect(settingsFileName(" ../Küche: Wand/2 ")).toBe("libration-küche-wand-2.json");
    expect(settingsFileName("🌙")).toBe("libration-preset.json");
  });
});
