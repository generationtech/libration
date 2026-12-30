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

import type { AppConfig } from "../config/appConfig";
import { getActiveAppConfig } from "../config/displayPresets";
import { createLayerFromSpec } from "../layers/sceneLayerCreators";
import { planSceneLayers, type SceneLayerPlan } from "../layers/sceneLayerPlan";
import { LayerRegistry } from "../layers/LayerRegistry";

export function createLayerRegistryFromPlan(plan: SceneLayerPlan): LayerRegistry {
  const registry = new LayerRegistry();
  for (const spec of plan) {
    registry.register(createLayerFromSpec(spec));
  }
  return registry;
}

/** Builds the {@link LayerRegistry} for the authoritative {@link AppConfig.scene}. */
export function createLayerRegistryFromConfig(
  config: AppConfig = getActiveAppConfig(),
): LayerRegistry {
  return createLayerRegistryFromPlan(planSceneLayers(config));
}
