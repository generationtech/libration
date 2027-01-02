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
 * The factory scene: every stack row with its default source, opacity, and on/off state.
 */

import {
  DEFAULT_ASTRONOMY_PATH_THICKNESS,
  DEFAULT_SOLAR_ANALEMMA_STROKE_RGB,
} from "../../../core/astronomyOverlayStrokeAppearance";
import { DEFAULT_EARTHQUAKE_PRESENTATION } from "../../../core/earthquakePresentation";
import {
  DEFAULT_ECLIPSE_ALIGNMENT_ENABLED,
  DEFAULT_ECLIPSE_ALIGNMENT_INTENSITY,
  DEFAULT_ECLIPSE_ALIGNMENT_LUNAR_ENABLED,
  DEFAULT_ECLIPSE_ALIGNMENT_SOLAR_ENABLED,
  normalizeEclipseAlignmentPresentation,
} from "../../../core/eclipse/eclipseAlignmentAppearance";
import {
  DEFAULT_ECLIPSE_EVENT_INFORMATION_ENABLED,
  DEFAULT_ECLIPSE_LABELS_ENABLED,
  normalizeEclipseInfoPresentation,
} from "../../../core/eclipse/eclipseInfoAppearance";
import {
  DEFAULT_LUNAR_ECLIPSE_FORECAST_HORIZON_DAYS,
  DEFAULT_LUNAR_ECLIPSE_SHOW_MOON_SHADOW,
  DEFAULT_LUNAR_ECLIPSE_SHOW_VISIBILITY_FOOTPRINT,
  DEFAULT_LUNAR_VISIBILITY_FOOTPRINT_COLOR,
  DEFAULT_LUNAR_VISIBILITY_FOOTPRINT_THICKNESS,
} from "../../../core/eclipse/lunarEclipseAppearance";
import {
  DEFAULT_REFERENCE_CITY_ECLIPSE_CHROME_ENABLED,
  DEFAULT_REFERENCE_CITY_ECLIPSE_DETAILS_ENABLED,
} from "../../../core/eclipse/referenceCityEclipseAppearance";
import {
  DEFAULT_SOLAR_ECLIPSE_ACTIVE_SHADING_ENABLED,
  DEFAULT_SOLAR_ECLIPSE_ACTIVE_SHADING_INTENSITY,
  DEFAULT_SOLAR_ECLIPSE_FORECAST_HORIZON_DAYS,
  DEFAULT_SOLAR_ECLIPSE_SHOW_CENTRAL_BAND,
  DEFAULT_SOLAR_ECLIPSE_SHOW_CENTRAL_LINE,
  DEFAULT_SOLAR_ECLIPSE_SHOW_FORECAST_CORRIDOR,
  DEFAULT_SOLAR_ECLIPSE_SHOW_FORECAST_PARTIAL_REGION,
  DEFAULT_SOLAR_ECLIPSE_SHOW_LIVE_GROUND_POSITION,
  DEFAULT_SOLAR_ECLIPSE_SHOW_PARTIAL_REGION,
} from "../../../core/eclipse/solarEclipseAppearance";
import { DEFAULT_ISS_ORBITAL_PRESENTATION } from "../../../core/issOrbitalPresentation";
import {
  DEFAULT_LUNAR_GROUND_TRACK_FUTURE_HOURS,
  DEFAULT_LUNAR_GROUND_TRACK_PAST_HOURS,
} from "../../../core/lunarGroundTrack";
import {
  DEFAULT_LUNAR_GROUND_TRACK_FUTURE_COLOR,
  DEFAULT_LUNAR_GROUND_TRACK_PAST_COLOR,
} from "../../../core/lunarGroundTrackAppearance";
import { normalizeLunarHorizonPresentation } from "../../../core/lunarHorizonPresentation";
import { normalizeCivilDatesPresentation } from "../../../core/civilDatesPresentation";
import { normalizeSolarMeridiansPresentation } from "../../../core/solarMeridiansPresentation";
import { normalizeCountryBordersPresentation } from "../../../core/countryBordersPresentation";
import { normalizeClimateBandsPresentation } from "../../../core/climateBandsPresentation";
import { normalizeDayLengthPresentation } from "../../../core/dayLengthPresentation";
import { normalizeTidalPullPresentation } from "../../../core/tidalPullPresentation";
import { normalizeLocatorGridPresentation } from "../../../core/locatorGridPresentation";
import { normalizeTwilightLinesPresentation } from "../../../core/twilightLinesPresentation";
import { normalizeSeasonLinesPresentation } from "../../../core/seasonLinesPresentation";
import { normalizeTectonicPlatesPresentation } from "../../../core/tectonicPlatesPresentation";
import { normalizeOceanCurrentsPresentation } from "../../../core/oceanCurrentsPresentation";
import { normalizeCityLabelsPresentation } from "../../../core/cityLabelsPresentation";
import { normalizeRoutesPresentation } from "../../../core/routesPresentation";
import { normalizeOppositesPresentation } from "../../../core/oppositesPresentation";
import { normalizeTropicalStormsPresentation } from "../../../core/tropicalStormsPresentation";
import { normalizeSatellitesPresentation } from "../../../core/satellitesPresentation";
import { normalizeAirPressurePresentation } from "../../../core/airPressurePresentation";
import { normalizeFlowPresentation } from "../../../core/flowPresentation";
import type { FlowKind } from "../../../core/flow";
import { normalizeAirQualityPresentation } from "../../../core/airQualityPresentation";
import { normalizeLightningPresentation } from "../../../core/lightningPresentation";
import { normalizeWildfiresPresentation } from "../../../core/wildfiresPresentation";
import { normalizeFloodsPresentation } from "../../../core/floodsPresentation";
import { normalizeVolcanoesPresentation } from "../../../core/volcanoesPresentation";
import { normalizeShippingLanesPresentation } from "../../../core/shippingLanesPresentation";
import { normalizeFlightRoutesPresentation } from "../../../core/flightRoutesPresentation";
import { normalizeTimeZonesPresentation } from "../../../core/timeZonesPresentation";
import { DEFAULT_LUNAR_LOCUS_STROKE_RGB } from "../../../core/lunarLocus";
import {
  DEFAULT_MILKY_WAY_PRESENTATION,
  milkyWayPresentationToParameters,
} from "../../../core/milkyWayPresentation";
import {
  DEFAULT_PLANETARY_OBJECTS_PRESENTATION,
  planetaryObjectsPresentationToParameters,
} from "../../../core/planetaryObjectsPresentation";
import {
  DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
  DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
  DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE,
} from "../../../core/sceneIlluminationPresentationDefaults";
import { DEFAULT_SUBLUNAR_MARKER_APPEARANCE } from "../../../core/sublunarMarkerAppearance";
import { factoryBaseMapPresentationForMapId } from "../../baseMapAssetResolve";
import { DEFAULT_EMISSIVE_COMPOSITION_ASSET_ID } from "../../emissiveCompositionAssetResolve";
import {
  DEFAULT_CLOUD_PARTICIPATION_PRESENTATION,
  DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION,
} from "./illumination";
import { DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION } from "./overlayReadability";
import {
  DEFAULT_EQUIRECT_BASE_MAP_ID,
  DEFAULT_SCENE_ORDERING_MODE,
  DEFAULT_SCENE_PROJECTION_ID,
  DEFAULT_SCENE_VIEW_MODE,
  type SceneConfig,
  type SceneLayerInstance,
} from "./sceneTypes";

export const DEFAULT_AIR_TEMPERATURE_LAYER_OPACITY = 0.65;

/**
 * How warm the air near the ground is, from the forecasts of ECMWF. Fetched only while it is on.
 * Under the other maps in color, as it alone covers land and sea.
 */
const AIR_TEMPERATURE: SceneLayerInstance = {
  id: "airTemperature",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.6,
  opacity: DEFAULT_AIR_TEMPERATURE_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "ecmwf-air-temperature-v1" },
};

export const DEFAULT_LAND_RISK_LAYER_OPACITY = 0.8;

/**
 * How dry the land is, from Copernicus. Each is fetched only while it is on. Below the shading of
 * night, as it colors the ground itself.
 */
const DROUGHT: SceneLayerInstance = {
  id: "drought",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.5,
  opacity: DEFAULT_LAND_RISK_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "copernicus-drought-v1" },
};

const FIRE_DANGER: SceneLayerInstance = {
  id: "fireDanger",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.4,
  opacity: DEFAULT_LAND_RISK_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "copernicus-fire-danger-v1" },
};

export const DEFAULT_SEA_LAYER_OPACITY = 0.9;

/**
 * The sea in color, from NASA. Each is fetched only while it is on. Below the shading of night, as
 * it takes the place of the sea on the base map.
 */
const SEA_TEMPERATURE: SceneLayerInstance = {
  id: "seaTemperature",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.3,
  opacity: DEFAULT_SEA_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "nasa-sea-temperature-v1" },
};

const SEA_TEMPERATURE_ANOMALY: SceneLayerInstance = {
  id: "seaTemperatureAnomaly",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.2,
  opacity: DEFAULT_SEA_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "nasa-sea-temperature-anomaly-v1" },
};

const SEA_ICE: SceneLayerInstance = {
  id: "seaIce",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.1,
  opacity: DEFAULT_SEA_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "nasa-sea-ice-v1" },
};

const SOLAR: SceneLayerInstance = {
  id: "solarShading",
  family: "astronomy",
  type: "astronomyVector",
  enabled: true,
  order: 0,
  source: { kind: "derived", product: "solarDayNightShading" },
};

const GRID: SceneLayerInstance = {
  id: "grid",
  family: "reference",
  type: "referenceGrid",
  enabled: true,
  order: 1,
  source: { kind: "derived", product: "latLonGrid" },
};

/** Phase 3: data-driven static raster; default off so legacy views are unchanged. */
const STATIC_EQUIRECT: SceneLayerInstance = {
  id: "staticEquirectOverlay",
  family: "environment",
  type: "staticRaster",
  enabled: false,
  order: 2,
  opacity: 0.4,
  source: {
    kind: "staticRaster",
    // Placeholder: same shipped equirect as base map; enable + opacity in scene for visible blend tests.
    src: "/maps/world-equirectangular.jpg",
  },
};

/**
 * Clouds v1: Model B global equirect IR-derived overlay — lifecycle sourceId, default off.
 * Acquisition is outside rAF; layer reads sync-prepared views only.
 */
export const DEFAULT_CLOUDS_LAYER_OPACITY = 0.42;

export const DEFAULT_TRUE_COLOR_CLOUDS_LAYER_OPACITY = 1;

/**
 * Clouds and the sunlit ground as satellites see them. Beneath the shading of the night, which
 * darkens it like the base map; `sceneLayerPlan` puts the clouds of the night above it. Fetched only
 * while it is on.
 */
const TRUE_COLOR_CLOUDS: SceneLayerInstance = {
  id: "trueColorClouds",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: -0.1,
  opacity: DEFAULT_TRUE_COLOR_CLOUDS_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "satellites-true-color-clouds-v1" },
};

const GLOBAL_CLOUDS_IR: SceneLayerInstance = {
  id: "globalCloudsIr",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: 2.5,
  opacity: DEFAULT_CLOUDS_LAYER_OPACITY,
  source: {
    kind: "dynamicEquirectRaster",
    sourceId: "global-clouds-ir-v1",
  },
};

export const DEFAULT_PRECIPITATION_LAYER_OPACITY = 0.85;

/** Where it rains and snows, from the satellites of NASA. Fetched only while it is on. */
const PRECIPITATION: SceneLayerInstance = {
  id: "precipitation",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: 2.505,
  opacity: DEFAULT_PRECIPITATION_LAYER_OPACITY,
  source: { kind: "dynamicEquirectRaster", sourceId: "nasa-imerg-precipitation-v1" },
};

export const DEFAULT_AURORA_LAYER_OPACITY = 0.85;

/** Where the aurora may be seen, from the forecast of NOAA. Fetched only while it is on. */
const AURORA: SceneLayerInstance = {
  id: "aurora",
  family: "environment",
  type: "environmentRaster",
  enabled: false,
  order: 2.51,
  opacity: DEFAULT_AURORA_LAYER_OPACITY,
  source: { kind: "dynamicScalarGrid", sourceId: "noaa-aurora-forecast-v1" },
};

/**
 * Offline Milky Way zenith ribbon (LIB-049). Extended celestial structure, not a point object.
 * Presentation lives on derived source.parameters.
 */
const MILKY_WAY: SceneLayerInstance = {
  id: "milkyWay",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.6,
  opacity: 0.95,
  source: {
    kind: "derived",
    product: "milkyWay",
    parameters: milkyWayPresentationToParameters(DEFAULT_MILKY_WAY_PRESENTATION),
  },
};

/** NASA-derived solar eclipse overlay: live footprint plus optional forecast corridor. Default on. */
const SOLAR_ECLIPSE_ROW: SceneLayerInstance = {
  id: "solarEclipse",
  family: "astronomy",
  type: "astronomyVector",
  enabled: true,
  order: 2.7,
  source: {
    kind: "derived",
    product: "solarEclipseLiveFootprint",
    parameters: {
      showCentralLine: DEFAULT_SOLAR_ECLIPSE_SHOW_CENTRAL_LINE,
      showCentralBand: DEFAULT_SOLAR_ECLIPSE_SHOW_CENTRAL_BAND,
      showPartialRegion: DEFAULT_SOLAR_ECLIPSE_SHOW_PARTIAL_REGION,
      showForecastCorridor: DEFAULT_SOLAR_ECLIPSE_SHOW_FORECAST_CORRIDOR,
      showForecastPartialRegion: DEFAULT_SOLAR_ECLIPSE_SHOW_FORECAST_PARTIAL_REGION,
      forecastHorizonDays: DEFAULT_SOLAR_ECLIPSE_FORECAST_HORIZON_DAYS,
      showLiveGroundPosition: DEFAULT_SOLAR_ECLIPSE_SHOW_LIVE_GROUND_POSITION,
      activeEclipseShadingEnabled: DEFAULT_SOLAR_ECLIPSE_ACTIVE_SHADING_ENABLED,
      activeEclipseShadingIntensity: DEFAULT_SOLAR_ECLIPSE_ACTIVE_SHADING_INTENSITY,
    },
  },
};

/** NASA-derived lunar eclipse overlay: Moon Earth-shadow, labels, and forecast window. Default on. */
const LUNAR_ECLIPSE_ROW: SceneLayerInstance = {
  id: "lunarEclipse",
  family: "astronomy",
  type: "astronomyVector",
  enabled: true,
  order: 2.75,
  source: {
    kind: "derived",
    product: "lunarEclipseVisibility",
    parameters: {
      showMoonEclipseShadow: DEFAULT_LUNAR_ECLIPSE_SHOW_MOON_SHADOW,
      showVisibilityFootprint: DEFAULT_LUNAR_ECLIPSE_SHOW_VISIBILITY_FOOTPRINT,
      forecastHorizonDays: DEFAULT_LUNAR_ECLIPSE_FORECAST_HORIZON_DAYS,
      visibilityFootprintColor: DEFAULT_LUNAR_VISIBILITY_FOOTPRINT_COLOR,
      visibilityFootprintThickness: DEFAULT_LUNAR_VISIBILITY_FOOTPRINT_THICKNESS,
    },
  },
};

/**
 * DLC-2: Model B earthquake point features — lifecycle sourceId, default off.
 * Acquisition is outside rAF; layer reads sync-prepared views only.
 */
const EARTHQUAKES: SceneLayerInstance = {
  id: "earthquakes",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.5,
  opacity: 0.95,
  source: {
    kind: "dynamicPointFeatures",
    sourceId: "usgs-earthquakes-v1",
    parameters: { ...DEFAULT_EARTHQUAKE_PRESENTATION },
  },
};

const VOLCANOES: SceneLayerInstance = {
  id: "volcanoes",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.4,
  source: {
    kind: "dynamicPointFeatures",
    sourceId: "nasa-eonet-volcanoes-v1",
    parameters: { ...normalizeVolcanoesPresentation(undefined) },
  },
};

const FLOODS: SceneLayerInstance = {
  id: "floods",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.38,
  source: {
    kind: "dynamicPointFeatures",
    sourceId: "gdacs-floods-v1",
    parameters: { ...normalizeFloodsPresentation(undefined) },
  },
};

export const DEFAULT_WIND_LAYER_OPACITY = 0.9;

const flowRow = (
  kind: FlowKind,
  order: number,
  opacity = DEFAULT_WIND_LAYER_OPACITY,
): SceneLayerInstance => ({
  id: kind,
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  opacity,
  order,
  source: {
    kind: "derived",
    product: kind,
    parameters: { ...normalizeFlowPresentation(undefined) },
  },
});

/** Under the air pressure, whose numbers stay readable. */
const WIND = flowRow("wind", 2.71);
const JET_STREAM = flowRow("jetStream", 2.72);

/** With the other maps that take the place of the sea, below the shading of night. */
const WAVES = flowRow("waves", -0.15, DEFAULT_SEA_LAYER_OPACITY);
const SEA_CURRENTS = flowRow("seaCurrents", 2.705);

/** Over the lines of the map itself, under all that marks a place. */
const AIR_PRESSURE: SceneLayerInstance = {
  id: "airPressure",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.74,
  source: {
    kind: "derived",
    product: "airPressure",
    parameters: { ...normalizeAirPressurePresentation(undefined) },
  },
};

const LIGHTNING: SceneLayerInstance = {
  id: "lightning",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 2.765,
  source: {
    kind: "derived",
    product: "lightning",
    parameters: { ...normalizeLightningPresentation(undefined) },
  },
};

const AIR_QUALITY: SceneLayerInstance = {
  id: "airQuality",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 2.768,
  source: {
    kind: "derived",
    product: "airQuality",
    parameters: { ...normalizeAirQualityPresentation(undefined) },
  },
};

const WILDFIRES: SceneLayerInstance = {
  id: "wildfires",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 2.76,
  source: {
    kind: "derived",
    product: "wildfires",
    parameters: { ...normalizeWildfiresPresentation(undefined) },
  },
};

const TROPICAL_STORMS: SceneLayerInstance = {
  id: "tropicalStorms",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.45,
  source: {
    kind: "derived",
    product: "tropicalStorms",
    parameters: { ...normalizeTropicalStormsPresentation(undefined) },
  },
};

/**
 * DLC-3: Model B ISS orbital tracks — lifecycle sourceId, default off.
 * Acquisition is outside rAF; layer reads sync-prepared views only.
 */
const ORBITAL_TRACKS: SceneLayerInstance = {
  id: "orbitalTracks",
  family: "mobility",
  type: "astronomyVector",
  enabled: false,
  order: 3.6,
  opacity: 0.95,
  source: {
    kind: "dynamicTracks",
    sourceId: "iss-orbital-track-v1",
    parameters: { ...DEFAULT_ISS_ORBITAL_PRESENTATION },
  },
};

const SATELLITES: SceneLayerInstance = {
  id: "satellites",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.58,
  source: {
    kind: "derived",
    product: "satellites",
    parameters: { ...normalizeSatellitesPresentation(undefined) },
  },
};

/**
 * Offline planetary subpoints, ground tracks, and loci (LIB-048).
 * Presentation lives on derived source.parameters.
 */
const PLANETARY_OBJECTS: SceneLayerInstance = {
  id: "planetaryObjects",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 3.65,
  opacity: 0.95,
  source: {
    kind: "derived",
    product: "planetaryObjects",
    parameters: planetaryObjectsPresentationToParameters(DEFAULT_PLANETARY_OBJECTS_PRESENTATION),
  },
};

const CITY: SceneLayerInstance = {
  id: "cityPins",
  family: "annotation",
  type: "annotationPoints",
  enabled: true,
  order: 3,
  source: { kind: "derived", product: "referenceAndCustomCityPins" },
};

const SUBSOLAR: SceneLayerInstance = {
  id: "subsolarMarker",
  family: "astronomy",
  type: "astronomyVector",
  enabled: true,
  order: 4,
  source: { kind: "derived", product: "subsolarPoint" },
};

const TIME_ZONES: SceneLayerInstance = {
  id: "timeZones",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.61,
  source: {
    kind: "derived",
    product: "timeZones",
    parameters: { ...normalizeTimeZonesPresentation(undefined) },
  },
};

const CIVIL_DATES: SceneLayerInstance = {
  id: "civilDates",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.62,
  source: {
    kind: "derived",
    product: "civilDates",
    parameters: { ...normalizeCivilDatesPresentation(undefined) },
  },
};

const SOLAR_MERIDIANS: SceneLayerInstance = {
  id: "solarMeridians",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.63,
  source: {
    kind: "derived",
    product: "solarMeridians",
    parameters: { ...normalizeSolarMeridiansPresentation(undefined) },
  },
};

const DAY_LENGTH: SceneLayerInstance = {
  id: "dayLength",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.522,
  source: {
    kind: "derived",
    product: "dayLength",
    parameters: { ...normalizeDayLengthPresentation(undefined) },
  },
};

const TIDAL_PULL: SceneLayerInstance = {
  id: "tidalPull",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.524,
  source: {
    kind: "derived",
    product: "tidalPull",
    parameters: { ...normalizeTidalPullPresentation(undefined) },
  },
};

const LOCATOR_GRID: SceneLayerInstance = {
  id: "locatorGrid",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.53,
  source: {
    kind: "derived",
    product: "locatorGrid",
    parameters: { ...normalizeLocatorGridPresentation(undefined) },
  },
};

const TWILIGHT_LINES: SceneLayerInstance = {
  id: "twilightLines",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.64,
  source: {
    kind: "derived",
    product: "twilightLines",
    parameters: { ...normalizeTwilightLinesPresentation(undefined) },
  },
};

const SEASON_LINES: SceneLayerInstance = {
  id: "seasonLines",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.645,
  source: {
    kind: "derived",
    product: "seasonLines",
    parameters: { ...normalizeSeasonLinesPresentation(undefined) },
  },
};

const COUNTRY_BORDERS: SceneLayerInstance = {
  id: "countryBorders",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.58,
  source: {
    kind: "derived",
    product: "countryBorders",
    parameters: { ...normalizeCountryBordersPresentation(undefined) },
  },
};

const CLIMATE_BANDS: SceneLayerInstance = {
  id: "climateBands",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.52,
  source: {
    kind: "derived",
    product: "climateBands",
    parameters: { ...normalizeClimateBandsPresentation(undefined) },
  },
};

const TECTONIC_PLATES: SceneLayerInstance = {
  id: "tectonicPlates",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.56,
  source: {
    kind: "derived",
    product: "tectonicPlates",
    parameters: { ...normalizeTectonicPlatesPresentation(undefined) },
  },
};

const OCEAN_CURRENTS: SceneLayerInstance = {
  id: "oceanCurrents",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.54,
  source: {
    kind: "derived",
    product: "oceanCurrents",
    parameters: { ...normalizeOceanCurrentsPresentation(undefined) },
  },
};

const CITY_LABELS: SceneLayerInstance = {
  id: "cityLabels",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.9,
  source: {
    kind: "derived",
    product: "cityLabels",
    parameters: { ...normalizeCityLabelsPresentation(undefined) },
  },
};

const ROUTES: SceneLayerInstance = {
  id: "routes",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.85,
  source: {
    kind: "derived",
    product: "routes",
    parameters: { ...normalizeRoutesPresentation(undefined) },
  },
};

const OPPOSITES: SceneLayerInstance = {
  id: "opposites",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.8,
  source: {
    kind: "derived",
    product: "opposites",
    parameters: { ...normalizeOppositesPresentation(undefined) },
  },
};

const SHIPPING_LANES: SceneLayerInstance = {
  id: "shippingLanes",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.78,
  source: {
    kind: "derived",
    product: "shippingLanes",
    parameters: { ...normalizeShippingLanesPresentation(undefined) },
  },
};

const FLIGHT_ROUTES: SceneLayerInstance = {
  id: "flightRoutes",
  family: "reference",
  type: "referenceGrid",
  enabled: false,
  order: 2.77,
  source: {
    kind: "derived",
    product: "flightRoutes",
    parameters: { ...normalizeFlightRoutesPresentation(undefined) },
  },
};

/** Off until asked for: it needs an account that only the user can make. */
const LIVE_AIRCRAFT: SceneLayerInstance = {
  id: "liveAircraft",
  family: "annotation",
  type: "annotationPoints",
  enabled: false,
  order: 3.55,
  source: { kind: "derived", product: "liveAircraft" },
};

/** On from the start: it shows only what the user looks up in the Flights panel. */
const LIVE_FLIGHT: SceneLayerInstance = {
  id: "liveFlight",
  family: "annotation",
  type: "annotationPoints",
  enabled: true,
  order: 3.6,
  source: { kind: "derived", product: "liveFlight" },
};

const LUNAR_HORIZON: SceneLayerInstance = {
  id: "lunarHorizon",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 2.65,
  source: {
    kind: "derived",
    product: "lunarHorizon",
    parameters: { ...normalizeLunarHorizonPresentation(undefined) },
  },
};

const LUNAR_GROUND_TRACK_ROW: SceneLayerInstance = {
  id: "lunarGroundTrack",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 4.5,
  source: {
    kind: "derived",
    product: "sublunarGroundTrack",
    parameters: {
      pastHours: DEFAULT_LUNAR_GROUND_TRACK_PAST_HOURS,
      futureHours: DEFAULT_LUNAR_GROUND_TRACK_FUTURE_HOURS,
      pastColor: DEFAULT_LUNAR_GROUND_TRACK_PAST_COLOR,
      futureColor: DEFAULT_LUNAR_GROUND_TRACK_FUTURE_COLOR,
    },
  },
};

const LUNAR_LOCUS_ROW: SceneLayerInstance = {
  id: "lunarLocus",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 4.75,
  source: {
    kind: "derived",
    product: "sublunarLocus",
    parameters: {
      strokeColor: DEFAULT_LUNAR_LOCUS_STROKE_RGB,
      strokeThickness: DEFAULT_ASTRONOMY_PATH_THICKNESS,
      nodesVisible: true,
    },
  },
};

const SUBLUNAR: SceneLayerInstance = {
  id: "sublunarMarker",
  family: "astronomy",
  type: "astronomyVector",
  enabled: true,
  order: 5,
  source: {
    kind: "derived",
    product: "sublunarPoint",
    parameters: { ...DEFAULT_SUBLUNAR_MARKER_APPEARANCE },
  },
};

/** Phase 4: equation-of-time ground track; default off so the legacy stack is visually unchanged. */
const SOLAR_ANALEMMA_ROW: SceneLayerInstance = {
  id: "solarAnalemma",
  family: "astronomy",
  type: "astronomyVector",
  enabled: false,
  order: 6,
  source: {
    kind: "derived",
    product: "solarAnalemmaGroundTrack",
    parameters: {
      strokeColor: DEFAULT_SOLAR_ANALEMMA_STROKE_RGB,
      strokeThickness: DEFAULT_ASTRONOMY_PATH_THICKNESS,
    },
  },
};

const DEFAULT_STACK: readonly SceneLayerInstance[] = [
  AIR_TEMPERATURE,
  DROUGHT,
  FIRE_DANGER,
  SEA_TEMPERATURE,
  SEA_TEMPERATURE_ANOMALY,
  WAVES,
  SEA_ICE,
  TRUE_COLOR_CLOUDS,
  SOLAR,
  GRID,
  STATIC_EQUIRECT,
  GLOBAL_CLOUDS_IR,
  PRECIPITATION,
  AURORA,
  MILKY_WAY,
  TIME_ZONES,
  CITY_LABELS,
  ROUTES,
  OPPOSITES,
  SHIPPING_LANES,
  FLIGHT_ROUTES,
  CIVIL_DATES,
  SOLAR_MERIDIANS,
  CLIMATE_BANDS,
  DAY_LENGTH,
  TIDAL_PULL,
  LOCATOR_GRID,
  TWILIGHT_LINES,
  SEASON_LINES,
  OCEAN_CURRENTS,
  TECTONIC_PLATES,
  COUNTRY_BORDERS,
  LUNAR_HORIZON,
  SOLAR_ECLIPSE_ROW,
  LUNAR_ECLIPSE_ROW,
  SEA_CURRENTS,
  WIND,
  JET_STREAM,
  AIR_PRESSURE,
  CITY,
  WILDFIRES,
  LIGHTNING,
  AIR_QUALITY,
  FLOODS,
  VOLCANOES,
  TROPICAL_STORMS,
  LIVE_AIRCRAFT,
  LIVE_FLIGHT,
  EARTHQUAKES,
  SATELLITES,
  ORBITAL_TRACKS,
  PLANETARY_OBJECTS,
  SUBSOLAR,
  LUNAR_GROUND_TRACK_ROW,
  LUNAR_LOCUS_ROW,
  SUBLUNAR,
  SOLAR_ANALEMMA_ROW,
];

/** Rows whose opacity is a setting, with a default of its own. */
const OWN_OPACITY: ReadonlySet<string> = new Set<SceneLayerInstance["id"]>([
  "airTemperature",
  "wind",
  "jetStream",
  "waves",
  "seaCurrents",
  "drought",
  "fireDanger",
  "seaTemperature",
  "seaTemperatureAnomaly",
  "seaIce",
  "trueColorClouds",
  "globalCloudsIr",
  "precipitation",
  "aurora",
]);

/** The factory row for a known stack id. */
export function defaultRowForLayerId(id: string): SceneLayerInstance | undefined {
  const row = DEFAULT_STACK.find((d) => d.id === id);
  return row && { ...row, opacity: OWN_OPACITY.has(id) ? row.opacity : 1 };
}

/** A fresh copy of the scene a new installation starts from. */
export function factoryScene(): SceneConfig {
  return {
    version: 1,
    projectionId: DEFAULT_SCENE_PROJECTION_ID,
    viewMode: DEFAULT_SCENE_VIEW_MODE,
    orderingMode: DEFAULT_SCENE_ORDERING_MODE,
    baseMap: {
      id: DEFAULT_EQUIRECT_BASE_MAP_ID,
      visible: true,
      opacity: 1,
      presentation: factoryBaseMapPresentationForMapId(DEFAULT_EQUIRECT_BASE_MAP_ID),
    },
    layers: DEFAULT_STACK.map((row) => defaultRowForLayerId(row.id)!),
    illumination: {
      moonlight: { mode: DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE },
      emissiveNightLights: {
        mode: DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
        assetId: DEFAULT_EMISSIVE_COMPOSITION_ASSET_ID,
        presentation: { ...DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION },
      },
      cloudParticipation: {
        mode: DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
        sourceId: DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID,
        presentation: { ...DEFAULT_CLOUD_PARTICIPATION_PRESENTATION },
      },
    },
    overlayReadability: {
      presentation: { ...DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION },
    },
    eclipseCircumstances: {
      detailsEnabled: DEFAULT_REFERENCE_CITY_ECLIPSE_DETAILS_ENABLED,
      chromeStatusEnabled: DEFAULT_REFERENCE_CITY_ECLIPSE_CHROME_ENABLED,
    },
    eclipseAlignment: normalizeEclipseAlignmentPresentation({
      enabled: DEFAULT_ECLIPSE_ALIGNMENT_ENABLED,
      solarEnabled: DEFAULT_ECLIPSE_ALIGNMENT_SOLAR_ENABLED,
      lunarEnabled: DEFAULT_ECLIPSE_ALIGNMENT_LUNAR_ENABLED,
      intensity: DEFAULT_ECLIPSE_ALIGNMENT_INTENSITY,
    }),
    eclipseInfo: normalizeEclipseInfoPresentation({
      labelsEnabled: DEFAULT_ECLIPSE_LABELS_ENABLED,
      eventInformationEnabled: DEFAULT_ECLIPSE_EVENT_INFORMATION_ENABLED,
    }),
  };
}
