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
 * UI-only topic areas for the Layers configuration tab. Not persisted — editor navigation only.
 */
export type LayersTopicId =
  | "layerMasters"
  | "map"
  | "illumination"
  | "eclipse"
  | "moonAndLibration"
  | "astronomyPaths"
  | "daylight"
  | "spaceObjects"
  | "places"
  | "earth"
  | "time"
  | "earthquakes"
  | "weather"
  | "sea"
  | "landRisk"
  | "advanced";

export const LAYERS_TOPIC_IDS: readonly LayersTopicId[] = [
  "layerMasters",
  "map",
  "illumination",
  "eclipse",
  "moonAndLibration",
  "astronomyPaths",
  "daylight",
  "spaceObjects",
  "places",
  "earth",
  "time",
  "earthquakes",
  "weather",
  "sea",
  "landRisk",
  "advanced",
];

export const DEFAULT_LAYERS_TOPIC: LayersTopicId = "layerMasters";

export function labelForLayersTopic(id: LayersTopicId): string {
  switch (id) {
    case "layerMasters":
      return "Show or hide";
    case "map":
      return "Map";
    case "illumination":
      return "Illumination";
    case "eclipse":
      return "Eclipse";
    case "moonAndLibration":
      return "Moon & libration";
    case "astronomyPaths":
      return "Astronomy paths";
    case "daylight":
      return "Daylight and tides";
    case "spaceObjects":
      return "Space objects";
    case "places":
      return "Places and routes";
    case "earth":
      return "Earth";
    case "time":
      return "Time";
    case "earthquakes":
      return "Earthquakes, volcanoes, floods, fires";
    case "weather":
      return "Weather";
    case "sea":
      return "Sea";
    case "landRisk":
      return "Fire danger and drought";
    case "advanced":
      return "Advanced";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

export function descriptionForLayersTopic(id: LayersTopicId): string {
  switch (id) {
    case "layerMasters":
      return "What the scene shows. The other topics set how each part looks.";
    case "map":
      return "The base map, its display tuning, and its source.";
    case "illumination":
      return "Moonlight and city lights on the night side.";
    case "eclipse":
      return "Solar and lunar eclipses on the map and from the reference city.";
    case "moonAndLibration":
      return "The size of the Moon and its libration mark.";
    case "astronomyPaths":
      return "The lunar ground track, the lunar locus, and the solar analemma.";
    case "daylight":
      return "Lines of twilight and of the seasons, the length of the day, and the pull of the tide.";
    case "spaceObjects":
      return "The ISS, other satellites, the planets, and the Milky Way.";
    case "places":
      return "City names, your routes, the places opposite your pins, shipping lanes, flight routes, and the locator grid. Pins and routes are made in the Pins tab.";
    case "earth":
      return "Climate bands, ocean currents, tectonic plates, and country borders.";
    case "time":
      return "Lines where clocks or the date change, and noon and midnight by the Sun.";
    case "earthquakes":
      return "Recent earthquakes, volcanoes that erupt or rest, floods, and fires seen from space.";
    case "weather":
      return "Clouds, rain and snow from satellites, the temperature, air quality, the aurora forecast, and tropical storms.";
    case "sea":
      return "How warm the sea is, where it is warmer or colder than usual, and its ice.";
    case "landRisk":
      return "Where a fire would spread easily, and where drought harms crops.";
    case "advanced":
      return "How overlays stay readable over bright and dark ground.";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}
