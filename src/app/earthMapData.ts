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
import oceanCurrentsUrl from "../assets/earth/ocean-currents.bin?url";
import tectonicPlatesUrl from "../assets/earth/tectonic-plates.bin?url";
import { type EarthMap, type EarthMapId, decodeEarthMap } from "../core/earthMap";
import { onceLoaded } from "./bundledFile";

export const EARTH_MAP_LOADERS: Readonly<Record<EarthMapId, () => Promise<EarthMap>>> = {
  oceanCurrents: onceLoaded(oceanCurrentsUrl, decodeEarthMap),
  tectonicPlates: onceLoaded(tectonicPlatesUrl, decodeEarthMap),
  countryBorders: onceLoaded(countryBordersUrl, decodeEarthMap),
  cityLabels: onceLoaded(cityLabelsUrl, decodeEarthMap),
};
