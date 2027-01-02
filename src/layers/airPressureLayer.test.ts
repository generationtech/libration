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
import { buildAirPressureScenario, WEATHER_SCENARIO_UTC } from "../dev/weatherScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { AIR_PRESSURE_LAYER_ID } from "./airPressureLayer";
import { isAirPressurePayload } from "./airPressurePayload";

const layerOf = (enabled: boolean) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { airPressure: enabled }),
  })
    .getActiveLayers()
    .find(({ id }) => id === AIR_PRESSURE_LAYER_ID);
const view = buildAirPressureScenario();
const stateWith = (getPreparedAirPressure: () => typeof view | null) =>
  layerOf(true)!.getState(
    createTimeContext(Date.parse(WEATHER_SCENARIO_UTC), 0, false, {
      dynamicDataLifecycle: {
        getPreparedAirPressure,
      } as unknown as DynamicDataLifecycleAttachment,
    }),
  );

describe("air pressure layer", () => {
  it("is off until it is turned on, and is drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)!.type).toBe("vector");
  });

  it("shows the lines, highs, and lows once they are known", () => {
    expect(stateWith(() => null).visible).toBe(false);
    const { visible, data } = stateWith(() => view);
    expect(visible).toBe(true);
    if (!isAirPressurePayload(data)) throw new Error("no air pressure");
    expect(data.isobars).toBe(view.isobars);
    expect(data.centers).toBe(view.centers);
    expect(data.pinNames.pins.length).toBeGreaterThan(0);
  });
});
