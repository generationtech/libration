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

/** Loads the bundled maps of Earth, each when a layer first needs it. */

import cityLabelsUrl from "../assets/earth/cities.bin?url";
import countryBordersUrl from "../assets/earth/country-borders.bin?url";
import flightRoutesUrl from "../assets/earth/flight-routes.bin?url";
import oceanCurrentsUrl from "../assets/earth/ocean-currents.bin?url";
import shippingLanesUrl from "../assets/earth/shipping-lanes.bin?url";
import tectonicPlatesUrl from "../assets/earth/tectonic-plates.bin?url";
import { type EarthMap, type EarthMapId, type EarthMaps, decodeEarthMap } from "../core/earthMap";
import { withGreatCircles } from "../core/flightRoutes";
import { onceLoaded } from "./bundledFile";

const EARTH_MAP_LOADERS: Readonly<Record<EarthMapId, () => Promise<EarthMap>>> = {
  oceanCurrents: onceLoaded(oceanCurrentsUrl, decodeEarthMap),
  tectonicPlates: onceLoaded(tectonicPlatesUrl, decodeEarthMap),
  countryBorders: onceLoaded(countryBordersUrl, decodeEarthMap),
  cityLabels: onceLoaded(cityLabelsUrl, decodeEarthMap),
  shippingLanes: onceLoaded(shippingLanesUrl, decodeEarthMap),
  flightRoutes: onceLoaded(flightRoutesUrl, (bytes) => withGreatCircles(decodeEarthMap(bytes))),
};

/** Puts a map in the session's maps, if it is not there yet. */
export function loadEarthMap(session: { earthMaps: EarthMaps }, id: EarthMapId): void {
  if (session.earthMaps[id]) {
    return;
  }
  EARTH_MAP_LOADERS[id]().then(
    (map) => {
      session.earthMaps = { ...session.earthMaps, [id]: map };
    },
    (error: unknown) => console.warn(`No ${id} on the map:`, error),
  );
}
