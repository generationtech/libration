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

/** Which scene layers show an event, and turning them on. */

import type { SkyEvent } from "../../core/skyEvents/skyEvents";
import {
  applyLayerEnablementToScene,
  applyPlanetaryObjectsPresentationToScene,
  isSceneLayerEnabled,
  planetaryObjectsPresentationFromScene,
  type SceneConfig,
  type SceneStackLayerId,
} from "./sceneConfig";

const LAYER_OF_KIND: Readonly<Record<SkyEvent["kind"], SceneStackLayerId>> = {
  solarEclipse: "solarEclipse",
  lunarEclipse: "lunarEclipse",
  season: "subsolarMarker",
  supermoon: "sublunarMarker",
  conjunction: "planetaryObjects",
};

export function isSkyEventOnMap(scene: SceneConfig, event: SkyEvent): boolean {
  if (!isSceneLayerEnabled(scene, LAYER_OF_KIND[event.kind])) {
    return false;
  }
  if (!event.planets) {
    return true;
  }
  const { currentSubpointsEnabled, bodies } = planetaryObjectsPresentationFromScene(scene);
  return currentSubpointsEnabled && event.planets.every((id) => bodies[id].enabled);
}

export function showSkyEventOnMap(scene: SceneConfig, event: SkyEvent): SceneConfig {
  const shown = applyLayerEnablementToScene(scene, { [LAYER_OF_KIND[event.kind]]: true });
  return event.planets
    ? applyPlanetaryObjectsPresentationToScene(shown, {
        currentSubpointsEnabled: true,
        bodies: Object.fromEntries(event.planets.map((id) => [id, { enabled: true }])),
      })
    : shown;
}
