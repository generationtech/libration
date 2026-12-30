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

import {
  LOOK_PARTS,
  applyParts,
  takeParts,

} from "./v2/configParts";
import {
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "./v2/librationConfig";
import {
  SCENE_STACK_LAYER_IDS,
  applyLayerEnablementToScene,
  applyPlanetaryObjectsPresentationToScene,
  planetaryObjectsPresentationFromScene,
  type SceneStackLayerId,
} from "./v2/sceneConfig";

/** A preset that comes with Libration. It may change less than all of a part. */
export type BuiltInPreset = {
  id: string;
  name: string;
  description: string;
  apply: (draft: LibrationConfigV2) => void;
};

/** Shows these layers and no others. How each one is drawn stays as the person set it. */
function showOnly(...shown: readonly SceneStackLayerId[]): BuiltInPreset["apply"] {
  const enablement = Object.fromEntries(
    SCENE_STACK_LAYER_IDS.map((id) => [id, shown.includes(id)]),
  );
  return (draft) => {
    draft.scene = applyLayerEnablementToScene(draft.scene, { ...enablement, baseMap: true });
  };
}



const EYE_VISIBLE_PLANETS = ["mercury", "venus", "mars", "jupiter", "saturn"] as const;

/** Every planet is off at first; without this the planets layer would be on and empty. */
function showSomePlanets(draft: LibrationConfigV2): void {
  const { bodies } = planetaryObjectsPresentationFromScene(draft.scene);
  if (!Object.values(bodies).some((body) => body.enabled)) {
    draft.scene = applyPlanetaryObjectsPresentationToScene(draft.scene, {
      bodies: Object.fromEntries(EYE_VISIBLE_PLANETS.map((id) => [id, { enabled: true }])),
    });
  }
}

const showNightSky = showOnly(
  "solarShading",
  "cityPins",
  "sublunarMarker",
  "planetaryObjects",
  "milkyWay",
);

export const BUILT_IN_PRESETS: readonly BuiltInPreset[] = [
  {
    id: "factory",
    name: "Factory look",
    description: "The map, layers, colors, sizes, and fonts as they first came.",
    apply: (draft) => applyParts(draft, takeParts(defaultLibrationConfigV2(), LOOK_PARTS)),
  },
  {
    id: "quiet",
    name: "Quiet map",
    description: "Only day and night and your pins.",
    apply: showOnly("solarShading", "cityPins"),
  },
  {
    id: "sunAndMoon",
    name: "Sun and Moon",
    description: "Where each is overhead, the paths they trace, moonrise and moonset, and eclipses.",
    apply: showOnly(
      "solarShading",
      "grid",
      "cityPins",
      "subsolarMarker",
      "solarAnalemma",
      "sublunarMarker",
      "lunarGroundTrack",
      "lunarLocus",
      "lunarHorizon",
      "solarEclipse",
      "lunarEclipse",
    ),
  },
  {
    id: "nightSky",
    name: "Night sky",
    description: "The Moon, the planets, and the Milky Way.",
    apply: (draft) => {
      showNightSky(draft);
      showSomePlanets(draft);
    },
  },
  {
    id: "liveEarth",
    name: "Live Earth",
    description: "Clouds, earthquakes, and the space station, from the Internet.",
    apply: showOnly("solarShading", "cityPins", "globalCloudsIr", "earthquakes", "orbitalTracks"),
  },
  {
    id: "largeText",
    name: "Large text",
    description: "Bigger hours, clock, and pins, to read from across a room.",
    apply: (draft) => {
      const { layout } = draft.chrome;
      layout.hourMarkers.layout.sizeMultiplier = 1.8;
      layout.bottomTimeStackSizeMultiplier = 1.6;
      draft.pins.presentation.scale = "large";
    },
  },
];

/** Whether using a preset now would change nothing. */
export function isPresetInUse(
  config: LibrationConfigV2,
  apply: (draft: LibrationConfigV2) => void,
): boolean {
  const before = normalizeLibrationConfig(config);
  const draft = normalizeLibrationConfig(config);
  apply(draft);
  return JSON.stringify(normalizeLibrationConfig(draft)) === JSON.stringify(before);
}
