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
import { BUILT_IN_PRESETS, isPresetInUse } from "./builtInPresets";
import { LOOK_PARTS, takeParts } from "./v2/configParts";
import {
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "./v2/librationConfig";
import {
  applyLayerEnablementToScene,
  applyPlanetaryObjectsPresentationToScene,
  isSceneLayerEnabled,
  planetaryObjectsPresentationFromScene,
} from "./v2/sceneConfig";

function use(config: LibrationConfigV2, id: string): LibrationConfigV2 {
  const draft = normalizeLibrationConfig(config);
  BUILT_IN_PRESETS.find((preset) => preset.id === id)!.apply(draft);
  return normalizeLibrationConfig(draft);
}

function inUse(config: LibrationConfigV2): string[] {
  return BUILT_IN_PRESETS.filter(({ apply }) => isPresetInUse(config, apply)).map(({ id }) => id);
}

describe("built-in presets", () => {
  it("say the factory look is in use on a fresh install, also after a reload", () => {
    const fresh = defaultLibrationConfigV2();
    expect(inUse(fresh)).toEqual(["factory"]);
    expect(inUse(JSON.parse(JSON.stringify(fresh)) as LibrationConfigV2)).toEqual(["factory"]);
  });

  it.each(BUILT_IN_PRESETS.map(({ id }) => id))("%s is in use once used", (id) => {
    expect(inUse(use(defaultLibrationConfigV2(), id))).toContain(id);
  });

  it("factory look puts the look back and keeps the city, the pins, and the playback", () => {
    const mine = defaultLibrationConfigV2();
    mine.scene = applyLayerEnablementToScene(mine.scene, { grid: false, milkyWay: true });
    mine.chrome.layout.tickTapeAreaBackgroundColor = "#123456";
    mine.pins.presentation.scale = "large";
    mine.chrome.displayTime.referenceTimeZone = { source: "fixed", timeZone: "Asia/Tokyo" };
    mine.pins.custom = [{ id: "a", label: "Home", latitude: 1, longitude: 2, enabled: true }];
    const kept = ["pins", "place", "playback"] as const;

    const after = use(mine, "factory");
    expect(takeParts(after, LOOK_PARTS)).toEqual(takeParts(defaultLibrationConfigV2(), LOOK_PARTS));
    expect(takeParts(after, kept)).toEqual(takeParts(normalizeLibrationConfig(mine), kept));
  });

  it("choose the layers and leave how each is drawn", () => {
    const mine = defaultLibrationConfigV2();
    mine.scene.layers.find((row) => row.id === "globalCloudsIr")!.opacity = 0.9;
    const after = use(mine, "liveEarth");
    expect(isSceneLayerEnabled(after.scene, "globalCloudsIr")).toBe(true);
    expect(isSceneLayerEnabled(after.scene, "grid")).toBe(false);
    expect(after.scene.layers.find((row) => row.id === "globalCloudsIr")!.opacity).toBe(0.9);
  });

  it("night sky shows the planets a person chose, or the bright ones when none is", () => {
    const shown = (config: LibrationConfigV2) =>
      Object.entries(planetaryObjectsPresentationFromScene(config.scene).bodies)
        .filter(([, body]) => body.enabled)
        .map(([id]) => id);
    const fresh = defaultLibrationConfigV2();
    expect(shown(use(fresh, "nightSky"))).toEqual(["mercury", "venus", "mars", "jupiter", "saturn"]);
    fresh.scene = applyPlanetaryObjectsPresentationToScene(fresh.scene, {
      bodies: { neptune: { enabled: true } },
    });
    expect(shown(use(fresh, "nightSky"))).toEqual(["neptune"]);
  });

  it("combine, and the last one wins where two overlap", () => {
    const both = use(use(defaultLibrationConfigV2(), "largeText"), "nightSky");
    expect(inUse(both)).toEqual(["nightSky", "largeText"]);
    expect(inUse(use(both, "quiet"))).toEqual(["quiet", "largeText"]);
  });
});
