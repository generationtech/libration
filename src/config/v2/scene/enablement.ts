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

/**
 * Reading and writing which scene content is switched on.
 */

import { factoryScene } from "./factoryScene";
import type { LayerEnablement, SceneConfig, SceneContentId } from "./sceneTypes";

/** The factory scene, optionally with some content switched on or off. */
export function buildDefaultSceneConfig(enablement: LayerEnablement = {}): SceneConfig {
  return applyLayerEnablementToScene(factoryScene(), enablement);
}

/** Whether the scene has this content switched on. The scene is the only record of it (ADR 0039). */
export function isSceneLayerEnabled(scene: SceneConfig, id: SceneContentId): boolean {
  return id === "baseMap"
    ? scene.baseMap.visible
    : (scene.layers.find((row) => row.id === id)?.enabled ?? false);
}

/** Switches scene content on or off, preserving order and every other scene field. */
export function applyLayerEnablementToScene(
  scene: SceneConfig,
  enablement: LayerEnablement,
): SceneConfig {
  const byId: Readonly<Record<string, boolean | undefined>> = enablement;
  return {
    ...scene,
    baseMap: { ...scene.baseMap, visible: enablement.baseMap ?? scene.baseMap.visible },
    layers: scene.layers.map((row) => ({ ...row, enabled: byId[row.id] ?? row.enabled })),
  };
}
