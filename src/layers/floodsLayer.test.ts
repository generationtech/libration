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
import { applyFloodsPresentationToScene, applyLayerEnablementToScene } from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import { buildFloodsScenarioView, FLOODS_SCENARIO_UTC } from "../dev/floodsScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { FLOODS_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import { FLOODS_LAYER_ID } from "./floodsLayer";
import { isFloodsPayload } from "./floodsPayload";

const layerOf = (enabled: boolean, severeOnly = false) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyFloodsPresentationToScene(
      applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { floods: enabled }),
      { severeOnly },
    ),
  })
    .getActiveLayers()
    .find(({ id }) => id === FLOODS_LAYER_ID);
const timeAt = (utc: string, loaded = true) =>
  createTimeContext(Date.parse(utc), 0, false, {
    dynamicDataLifecycle: {
      getPreparedPointFeatures: (sourceId: string) =>
        loaded && sourceId === FLOODS_SOURCE_ID ? buildFloodsScenarioView() : null,
    } as unknown as DynamicDataLifecycleAttachment,
  });
const floodsIn = (time: ReturnType<typeof timeAt>, severeOnly?: boolean) => {
  const { visible, data } = layerOf(true, severeOnly)!.getState(time);
  const floods = isFloodsPayload(data) ? data.floods : [];
  expect(visible).toBe(floods.length > 0);
  return floods;
};

describe("floods layer", () => {
  it("is off until it is turned on, and drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)?.type).toBe("vector");
  });

  it("holds the floods at the time shown, and nothing before the list is there", () => {
    expect(floodsIn(timeAt(FLOODS_SCENARIO_UTC))).toHaveLength(16);
    expect(floodsIn(timeAt("2021-07-01T00:00:00Z"))).toHaveLength(1);
    expect(floodsIn(timeAt(FLOODS_SCENARIO_UTC, false))).toHaveLength(0);
  });

  it("holds only the severe ones when asked to", () => {
    const alerts = floodsIn(timeAt(FLOODS_SCENARIO_UTC), true).map(({ alert }) => alert);
    expect(alerts).toEqual(["red", "red", "orange"]);
  });
});
