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
import { applyLayerEnablementToScene, applyLayerOpacityToScene } from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import { LIGHTNING_SCENARIO_UTC, buildLightningScenario } from "../dev/lightningScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { LIGHTNING_LAYER_ID } from "./lightningLayer";
import { isLightningPayload } from "./lightningPayload";

const layerOf = (enabled: boolean) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyLayerOpacityToScene(
      applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { lightning: enabled }),
      "lightning",
      0.5,
    ),
  })
    .getActiveLayers()
    .find(({ id }) => id === LIGHTNING_LAYER_ID);
const view = buildLightningScenario();
const stateWith = (loaded: boolean) =>
  layerOf(true)!.getState(
    createTimeContext(Date.parse(LIGHTNING_SCENARIO_UTC), 0, false, {
      dynamicDataLifecycle: {
        getPreparedLightning: () => (loaded ? view : null),
      } as unknown as DynamicDataLifecycleAttachment,
    }),
  );

describe("lightning layer", () => {
  it("is off until it is turned on, and is drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)!.type).toBe("vector");
  });

  it("shows nothing until lightning is known", () => {
    expect(stateWith(false).visible).toBe(false);
    const { visible, opacity, data } = stateWith(true);
    expect([visible, opacity]).toEqual([true, 0.5]);
    expect(isLightningPayload(data) && data.pictures).toBe(view.pictures);
  });
});
