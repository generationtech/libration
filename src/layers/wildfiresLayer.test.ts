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
import { buildWildfiresScenario, WILDFIRES_SCENARIO_UTC } from "../dev/wildfiresScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { WILDFIRES_LAYER_ID } from "./wildfiresLayer";
import { isWildfiresPayload } from "./wildfiresPayload";

const layerOf = (enabled: boolean) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { wildfires: enabled }),
  })
    .getActiveLayers()
    .find(({ id }) => id === WILDFIRES_LAYER_ID);
const view = buildWildfiresScenario();
const stateAt = (afterMs: number, loaded = true) =>
  layerOf(true)!.getState(
    createTimeContext(Date.parse(WILDFIRES_SCENARIO_UTC) + afterMs, 0, false, {
      dynamicDataLifecycle: {
        getPreparedWildfires: () => (loaded ? view : null),
      } as unknown as DynamicDataLifecycleAttachment,
    }),
  );
const untilMs = (afterMs: number) => {
  const { data } = stateAt(afterMs);
  return isWildfiresPayload(data) ? data.untilMs : NaN;
};

describe("wildfires layer", () => {
  it("is off until it is turned on, and is drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)!.type).toBe("vector");
  });

  it("shows nothing until fires are known", () => {
    expect(stateAt(0).visible).toBe(true);
    expect(stateAt(0, false).visible).toBe(false);
  });

  it("moves on every ten minutes, never ahead of the time shown", () => {
    const start = Date.parse(WILDFIRES_SCENARIO_UTC);
    expect(untilMs(0)).toBe(start);
    expect(untilMs(599_999)).toBe(start);
    expect(untilMs(600_000)).toBe(start + 600_000);
  });
});
