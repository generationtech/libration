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
import { createLayerRegistryFromConfig } from "../app/bootstrap";
import { DEFAULT_APP_CONFIG } from "../config/appConfig";
import { applyLayerEnablementToScene } from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import { buildVolcanoesScenarioView, VOLCANOES_SCENARIO_UTC } from "../dev/volcanoesScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { VOLCANOES_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import { VOLCANOES_LAYER_ID } from "./volcanoesLayer";
import { isVolcanoesPayload } from "./volcanoesPayload";

const layerOf = (enabled: boolean) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { volcanoes: enabled }),
  })
    .getActiveLayers()
    .find(({ id }) => id === VOLCANOES_LAYER_ID);
const timeAt = (utc: string, loaded = true) =>
  createTimeContext(Date.parse(utc), 0, false, {
    dynamicDataLifecycle: {
      getPreparedPointFeatures: (sourceId: string) =>
        loaded && sourceId === VOLCANOES_SOURCE_ID ? buildVolcanoesScenarioView() : null,
    } as unknown as DynamicDataLifecycleAttachment,
  });

describe("erupting volcanoes layer", () => {
  it("is off until it is turned on", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)).toBeDefined();
  });

  it("holds the volcanoes erupting at the time shown, and nothing before the list is there", () => {
    const eruptionsIn = (time: ReturnType<typeof timeAt>) => {
      const { visible, data } = layerOf(true)!.getState(time);
      const count = isVolcanoesPayload(data) ? data.eruptions.length : NaN;
      expect(visible).toBe(count > 0);
      return count;
    };
    expect(eruptionsIn(timeAt(VOLCANOES_SCENARIO_UTC))).toBe(36);
    expect(eruptionsIn(timeAt("2019-01-01T00:00:00Z"))).toBeLessThan(10);
    expect(eruptionsIn(timeAt(VOLCANOES_SCENARIO_UTC, false))).toBe(0);
  });

  it("is of the kind the map draws as an overlay", () => {
    expect(layerOf(true)!.type).toBe("vector");
  });
});
