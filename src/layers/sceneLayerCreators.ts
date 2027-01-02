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

import { createAuroraLayer } from "./auroraLayer";
import { createBaseMapLayer } from "./baseMapLayer";
import { createCityPinsLayer } from "./cityPinsLayer";
import { createDynamicEquirectRasterOverlayLayer } from "./dynamicEquirectRasterOverlayLayer";
import { createDynamicPointFeaturesOverlayLayer } from "./dynamicPointFeaturesOverlayLayer";
import { createDynamicTracksOverlayLayer } from "./dynamicTracksOverlayLayer";
import { createLatLonGridLayer } from "./latLonGridLayer";
import { createLunarEclipseLayer } from "./lunarEclipseLayer";
import { createLunarGroundTrackLayer } from "./lunarGroundTrackLayer";
import { createLunarHorizonLayer } from "./lunarHorizonLayer";
import { createCivilDatesLayer } from "./civilDatesLayer";
import { createSolarMeridiansLayer } from "./solarMeridiansLayer";
import { createCountryBordersLayer } from "./countryBordersLayer";
import { createClimateBandsLayer } from "./climateBandsLayer";
import { createDayLengthLayer } from "./dayLengthLayer";
import { createTidalPullLayer } from "./tidalPullLayer";
import { createLocatorGridLayer } from "./locatorGridLayer";
import { createTwilightLinesLayer } from "./twilightLinesLayer";
import { createSeasonLinesLayer } from "./seasonLinesLayer";
import { createTectonicPlatesLayer } from "./tectonicPlatesLayer";
import { createOceanCurrentsLayer } from "./oceanCurrentsLayer";
import { createCityLabelsLayer } from "./cityLabelsLayer";
import { createRoutesLayer } from "./routesLayer";
import { createOppositesLayer } from "./oppositesLayer";
import { createShippingLanesLayer } from "./shippingLanesLayer";
import { createFlightRoutesLayer } from "./flightRoutesLayer";
import { createTimeZonesLayer } from "./timeZonesLayer";
import { createLunarLocusLayer } from "./lunarLocusLayer";
import { createMilkyWayLayer } from "./milkyWayLayer";
import { createPlanetaryObjectsLayer } from "./planetaryObjectsLayer";
import { createSolarAnalemmaLayer } from "./solarAnalemmaLayer";
import { createSolarEclipseLayer } from "./solarEclipseLayer";
import { createSolarShadingLayer } from "./solarShadingLayer";
import { createStaticEquirectRasterOverlayLayer } from "./staticEquirectRasterOverlayLayer";
import { createSublunarMarkerLayer } from "./sublunarMarkerLayer";
import { createSubsolarMarkerLayer } from "./subsolarMarkerLayer";
import type { Layer } from "./types";
import { createLiveAircraftLayer } from "./liveAircraftLayer";
import { createLiveFlightLayer } from "./liveFlightLayer";
import { createTropicalStormsLayer } from "./tropicalStormsLayer";
import { createSatellitesLayer } from "./satellitesLayer";
import { createAirPressureLayer } from "./airPressureLayer";
import {
  createJetStreamLayer,
  createSeaCurrentsLayer,
  createWavesLayer,
  createWindLayer,
} from "./flowLayer";
import { createAirQualityLayer } from "./airQualityLayer";
import { createLightningLayer } from "./lightningLayer";
import { createWildfiresLayer } from "./wildfiresLayer";
import { createFloodsLayer } from "./floodsLayer";
import { createVolcanoesLayer } from "./volcanoesLayer";

type CityPinsArgs = Parameters<typeof createCityPinsLayer>;

/** {@link createCityPinsLayer}'s positional arguments as one plain-data input. */
export type CityPinsLayerInput = {
  cities: CityPinsArgs[0];
  customPins: NonNullable<CityPinsArgs[1]>;
  presentation: CityPinsArgs[2];
  cityNameFontAssetId: CityPinsArgs[3];
  dateTimeFontAssetId: CityPinsArgs[4];
  options: NonNullable<CityPinsArgs[5]>;
};

/**
 * How each kind of scene layer is built, from its input alone.
 *
 * This module must not read application configuration. A layer keeps whatever it is given here for
 * its whole life, and the registry is rebuilt exactly when that input changes (ADR 0038), so
 * anything a layer needs from configuration has to arrive through its input.
 */
const SCENE_LAYER_CREATORS = {
  baseMap: createBaseMapLayer,
  staticEquirectRaster: createStaticEquirectRasterOverlayLayer,
  dynamicEquirectRaster: createDynamicEquirectRasterOverlayLayer,
  dynamicPointFeatures: createDynamicPointFeaturesOverlayLayer,
  aurora: createAuroraLayer,
  volcanoes: createVolcanoesLayer,
  floods: createFloodsLayer,
  tropicalStorms: createTropicalStormsLayer,
  airPressure: createAirPressureLayer,
  wind: createWindLayer,
  jetStream: createJetStreamLayer,
  waves: createWavesLayer,
  seaCurrents: createSeaCurrentsLayer,
  wildfires: createWildfiresLayer,
  airQuality: createAirQualityLayer,
  lightning: createLightningLayer,
  satellites: createSatellitesLayer,
  liveAircraft: createLiveAircraftLayer,
  liveFlight: createLiveFlightLayer,
  dynamicTracks: createDynamicTracksOverlayLayer,
  solarShading: createSolarShadingLayer,
  latLonGrid: createLatLonGridLayer,
  cityPins: (input: CityPinsLayerInput): Layer =>
    createCityPinsLayer(
      input.cities,
      input.customPins,
      input.presentation,
      input.cityNameFontAssetId,
      input.dateTimeFontAssetId,
      input.options,
    ),
  subsolarMarker: createSubsolarMarkerLayer,
  sublunarMarker: createSublunarMarkerLayer,
  lunarGroundTrack: createLunarGroundTrackLayer,
  countryBorders: createCountryBordersLayer,
  climateBands: createClimateBandsLayer,
  dayLength: createDayLengthLayer,
  tidalPull: createTidalPullLayer,
  locatorGrid: createLocatorGridLayer,
  twilightLines: createTwilightLinesLayer,
  seasonLines: createSeasonLinesLayer,
  tectonicPlates: createTectonicPlatesLayer,
  oceanCurrents: createOceanCurrentsLayer,
  cityLabels: createCityLabelsLayer,
  routes: createRoutesLayer,
  opposites: createOppositesLayer,
  shippingLanes: createShippingLanesLayer,
  flightRoutes: createFlightRoutesLayer,
  timeZones: createTimeZonesLayer,
  civilDates: createCivilDatesLayer,
  solarMeridians: createSolarMeridiansLayer,
  lunarHorizon: createLunarHorizonLayer,
  lunarLocus: createLunarLocusLayer,
  solarAnalemma: createSolarAnalemmaLayer,
  planetaryObjects: createPlanetaryObjectsLayer,
  milkyWay: createMilkyWayLayer,
  solarEclipse: createSolarEclipseLayer,
  lunarEclipse: createLunarEclipseLayer,
} as const;

export type SceneLayerKind = keyof typeof SCENE_LAYER_CREATORS;

type SceneLayerInput<K extends SceneLayerKind> = NonNullable<
  Parameters<(typeof SCENE_LAYER_CREATORS)[K]>[0]
>;

/** One layer to build: its kind and the complete plain-data input its creator receives. */
export type SceneLayerSpec = {
  [K in SceneLayerKind]: { readonly kind: K; readonly input: SceneLayerInput<K> };
}[SceneLayerKind];

export function createLayerFromSpec(spec: SceneLayerSpec): Layer {
  const create = SCENE_LAYER_CREATORS[spec.kind] as (input: SceneLayerSpec["input"]) => Layer;
  return create(spec.input);
}
