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

/** Shared, so that it is read once however many ask. */
export const loadCityMap = onceLoaded(cityLabelsUrl, decodeEarthMap);

const EARTH_MAP_LOADERS: Readonly<Record<EarthMapId, () => Promise<EarthMap>>> = {
  oceanCurrents: onceLoaded(oceanCurrentsUrl, decodeEarthMap),
  tectonicPlates: onceLoaded(tectonicPlatesUrl, decodeEarthMap),
  countryBorders: onceLoaded(countryBordersUrl, decodeEarthMap),
  cityLabels: loadCityMap,
  shippingLanes: onceLoaded(shippingLanesUrl, decodeEarthMap),
  flightRoutes: onceLoaded(flightRoutesUrl, (bytes) => withGreatCircles(decodeEarthMap(bytes))),
};

/** Puts a map in the session's maps, if it is not there yet. */
export async function loadEarthMap(
  session: { earthMaps: EarthMaps },
  id: EarthMapId,
): Promise<void> {
  if (session.earthMaps[id]) {
    return;
  }
  try {
    const map = await EARTH_MAP_LOADERS[id]();
    session.earthMaps = { ...session.earthMaps, [id]: map };
  } catch (error) {
    console.warn(`No ${id} on the map:`, error);
  }
}
