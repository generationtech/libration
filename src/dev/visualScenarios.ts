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

import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { AURORA_SCENARIO_UTC, buildAuroraScenarioView } from "./auroraScenario";
import { LIVE_AIRCRAFT_SCENARIO_UTC, buildLiveAircraftScenario } from "./liveAircraftScenario";
import { LIVE_FLIGHT_SCENARIO_UTC, buildLiveFlightScenario } from "./liveFlightScenario";
import { TROPICAL_STORMS_SCENARIO_UTC, buildTropicalStormsScenario } from "./tropicalStormsScenario";
import {
  EARTHQUAKES_MONTH_SCENARIO_UTC,
  buildEarthquakesMonthScenarioView,
} from "./earthquakesMonthScenario";
import { SATELLITES_SCENARIO_UTC, buildSatellitesScenario } from "./satellitesScenario";
import { AIR_QUALITY_SCENARIO_UTC, buildAirQualityScenario } from "./airQualityScenario";
import { LIGHTNING_SCENARIO_UTC, buildLightningScenario } from "./lightningScenario";
import { WILDFIRES_SCENARIO_UTC, buildWildfiresScenario } from "./wildfiresScenario";
import { FLOODS_SCENARIO_UTC, buildFloodsScenarioView } from "./floodsScenario";
import { VOLCANOES_SCENARIO_UTC, buildVolcanoesScenarioView } from "./volcanoesScenario";
import {
  PRECIPITATION_SCENARIO_UTC,
  buildPrecipitationScenarioView,
} from "./precipitationScenario";
import { TRUE_COLOR_CLOUDS_SCENARIO_UTC, buildTrueColorCloudsScenarioView } from "./trueColorCloudsScenario";
import { LAND_RISK_SCENARIO_UTC, buildLandRiskScenarioView } from "./landRiskScenario";
import {
  WEATHER_SCENARIO_UTC,
  buildAirPressureScenario,
  buildFlowScenario,
  buildAirTemperatureScenarioView,
} from "./weatherScenario";
import { SEA_SCENARIO_UTC, buildSeaScenarioViews } from "./seaScenario";
import {
  applyEarthquakePresentationToScene,
  applyEclipseAlignmentPresentationToScene,
  applyEclipseInfoPresentationToScene,
  applyLunarEclipsePresentationToScene,
  applyMilkyWayPresentationToScene,
  applyPlanetaryObjectsPresentationToScene,
  applySatellitesPresentationToScene,
  satellitesPresentationFromScene,
  type SceneConfig,
  applySolarEclipsePresentationToScene,
  applySublunarMarkerAppearanceToScene,
  applyLayerEnablementToScene,
  applyTwilightLinesPresentationToScene,
  applyFlowPresentationToScene,
  applyVolcanoesPresentationToScene,
} from "../config/v2/sceneConfig";
import {
  assertIsNormalizedLibrationConfig,
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "../config/v2/librationConfig";
import { setWorkingV2PersistenceSuppressed } from "../config/v2/workingV2Persistence";
import { LUNAR_LOCUS_EPOCH_UTC, type LunarLocusEpochId } from "../core/lunarLocus";
import {
  parseNightVeilTransferId,
  setDevNightVeilTransferOverride,
} from "../core/nightVeilFromSolarAltitude";
import {
  parseCloudsDisplayTransferId,
  setDevCloudsDisplayTransferOverride,
} from "../lifecycle/cloudsDisplayTransfer";
import {
  parseGibsGrayInterpretationId,
  setDevGibsGrayInterpretationOverride,
} from "../lifecycle/gibsBand13ColorMap";
import {
  parseRingCalibrationId,
  setDevRingCalibrationOverride,
} from "../lifecycle/cloudIrInterpretation";
import { SATELLITE_GROUP_IDS, type SatelliteGroupId } from "../core/satellitesPresentation";
import { REFERENCE_CITIES } from "../data/referenceCities";
import {
  setDevCloudsSectorDebugTint,
  setVisualScenarioExtraOverlayBuilder,
  setVisualScenarioPreparedEquirects,
  setVisualScenarioPreparedPointFeatures,
  setVisualScenarioStorms,
  setVisualScenarioSatellites,
  setVisualScenarioAirPressure,
  setVisualScenarioFlow,
  setVisualScenarioAirQuality,
  setVisualScenarioLightning,
  setVisualScenarioWildfires,
  setVisualScenarioPreparedScalarGrid,
  setVisualScenarioAircraft,
  setVisualScenarioWatchedFlight,
  setVisualScenarioPreparedTracks,
  setVisualScenarioRuntime,
  type VisualScenarioRuntime,
} from "./visualScenarioRuntime";
import {
  ISS_PRESENTATION_SCENARIO_UTC,
  buildIssPresentationPreparedTracksView,
} from "./issPresentationScenario";
import {
  EARTHQUAKE_PRESENTATION_SCENARIO_UTC,
  buildEarthquakePresentationPreparedPointFeaturesView,
} from "./earthquakePresentationScenario";
import {
  CLOUDS_PRESENTATION_SCENARIO_UTC,
  buildCloudsPresentationPreparedEquirectView,
} from "./cloudsPresentationScenario";
import {
  applyDevCloudsSectorDebugTint,
  parseCloudsSectorDebugMode,
  setDevCloudsSectorDebugMode,
} from "./cloudsSectorDebugTint";
import "./visualScenarioBanner.css";

export const VISUAL_SCENARIO_IDS = [
  "baseline",
  "terminator",
  "night",
  "zoomed",
  "twilight-presentation",
  "readability",
  "lunar-track",
  "lunar-locus",
  "lunar-horizon",
  "time-zones",
  "civil-dates",
  "solar-noon-midnight",
  "climate-bands",
  "twilight-lines",
  "season-lines",
  "day-length",
  "tidal-pull",
  "locator-grid",
  "ocean-currents",
  "tectonic-plates",
  "country-borders",
  "city-labels",
  "own-routes",
  "opposite-points",
  "shipping-lanes",
  "flight-routes",
  "full-top-band",
  "moon-libration",
  "iss-presentation",
  "earthquake-presentation",
  "earthquakes-month",
  "clouds",
  "true-color-clouds",
  "precipitation",
  "air-temperature",
  "sea-temperature",
  "sea-warmer-colder",
  "fire-danger",
  "drought",
  "aurora",
  "volcanoes",
  "volcanoes-resting",
  "floods",
  "tropical-storms",
  "air-pressure",
  "wind",
  "jet-stream",
  "waves",
  "sea-currents",
  "wildfires",
  "lightning",
  "air-quality",
  "satellites",
  "satellites-all",
  "live-flight",
  "live-aircraft",
  "live-aircraft-near",
  "planetary-objects",
  "milky-way",
  "solar-eclipse-total",
  "solar-eclipse-annular",
  "solar-eclipse-partial",
  "solar-eclipse-dateline",
  "solar-eclipse-2017",
  "solar-eclipse-forecast",
  "solar-eclipse-forecast-annular",
  "solar-eclipse-forecast-partial",
  "solar-eclipse-forecast-multiple",
  "lunar-eclipse-total",
  "lunar-eclipse-partial",
  "lunar-eclipse-horizon",
  "lunar-eclipse-forecast-total",
  "lunar-eclipse-2029",
] as const;

export type VisualScenarioId = (typeof VISUAL_SCENARIO_IDS)[number];

export const VISUAL_SCENARIO_UTC = {
  baseline: "2030-06-15T12:00:00.000Z",
  terminator: "2026-03-20T12:00:00.000Z",
  night: "2026-12-21T06:00:00.000Z",
  zoomed: "2026-12-21T06:00:00.000Z",
  "twilight-presentation": "2026-09-09T03:53:00.000Z",
  readability: "2026-06-21T12:00:00.000Z",
  "lunar-track": "2026-01-16T22:00:00.000Z",
  "lunar-locus": LUNAR_LOCUS_EPOCH_UTC.recent,
  "lunar-horizon": "2026-10-20T22:00:00.000Z",
  "time-zones": "2026-07-15T09:40:00.000Z",
  "civil-dates": "2026-07-15T17:20:00.000Z",
  "solar-noon-midnight": "2026-07-15T09:40:00.000Z",
  "ocean-currents": "2026-04-10T17:00:00.000Z",
  "tectonic-plates": "2026-04-10T04:00:00.000Z",
  "climate-bands": "2026-06-21T12:00:00.000Z",
  "twilight-lines": "2026-02-10T08:30:00.000Z",
  "season-lines": "2026-05-05T15:00:00.000Z",
  "day-length": "2026-07-20T12:00:00.000Z",
  "tidal-pull": "2026-08-12T17:00:00.000Z",
  "locator-grid": "2026-06-15T11:00:00.000Z",
  "country-borders": "2026-04-10T12:00:00.000Z",
  "city-labels": "2026-04-10T12:00:00.000Z",
  "own-routes": "2026-04-10T12:00:00.000Z",
  "opposite-points": "2026-04-10T12:00:00.000Z",
  "shipping-lanes": "2026-04-10T08:00:00.000Z",
  "flight-routes": "2026-04-10T14:00:00.000Z",
  /** Needle between two hours. */
  "full-top-band": "2026-10-20T14:37:00.000Z",
  "moon-libration": "2021-12-10T00:00:00.000Z",
  "iss-presentation": ISS_PRESENTATION_SCENARIO_UTC,
  "earthquake-presentation": EARTHQUAKE_PRESENTATION_SCENARIO_UTC,
  "earthquakes-month": EARTHQUAKES_MONTH_SCENARIO_UTC,
  clouds: CLOUDS_PRESENTATION_SCENARIO_UTC,
  "true-color-clouds": TRUE_COLOR_CLOUDS_SCENARIO_UTC,
  precipitation: PRECIPITATION_SCENARIO_UTC,
  "air-temperature": WEATHER_SCENARIO_UTC,
  "sea-temperature": SEA_SCENARIO_UTC,
  "sea-warmer-colder": SEA_SCENARIO_UTC,
  "fire-danger": LAND_RISK_SCENARIO_UTC,
  drought: LAND_RISK_SCENARIO_UTC,
  aurora: AURORA_SCENARIO_UTC,
  volcanoes: VOLCANOES_SCENARIO_UTC,
  "volcanoes-resting": VOLCANOES_SCENARIO_UTC,
  floods: FLOODS_SCENARIO_UTC,
  "tropical-storms": TROPICAL_STORMS_SCENARIO_UTC,
  "air-pressure": WEATHER_SCENARIO_UTC,
  wind: WEATHER_SCENARIO_UTC,
  "jet-stream": WEATHER_SCENARIO_UTC,
  waves: WEATHER_SCENARIO_UTC,
  "sea-currents": WEATHER_SCENARIO_UTC,
  wildfires: WILDFIRES_SCENARIO_UTC,
  lightning: LIGHTNING_SCENARIO_UTC,
  "air-quality": AIR_QUALITY_SCENARIO_UTC,
  satellites: SATELLITES_SCENARIO_UTC,
  "satellites-all": SATELLITES_SCENARIO_UTC,
  "live-flight": LIVE_FLIGHT_SCENARIO_UTC,
  "live-aircraft": LIVE_AIRCRAFT_SCENARIO_UTC,
  "live-aircraft-near": LIVE_AIRCRAFT_SCENARIO_UTC,
  "planetary-objects": "2026-08-19T15:30:00.000Z",
  "milky-way": "2026-08-19T06:00:00.000Z",
  "solar-eclipse-total": "2024-04-08T18:17:15.000Z",
  "solar-eclipse-annular": "2023-10-14T17:59:27.300Z",
  "solar-eclipse-partial": "2022-10-25T11:00:06.900Z",
  "solar-eclipse-dateline": "2016-03-09T01:57:09.400Z",
  "solar-eclipse-2017": "2017-08-21T18:25:29.700Z",
  "solar-eclipse-forecast": "2024-04-03T18:00:00.000Z",
  "solar-eclipse-forecast-annular": "2023-10-09T18:00:00.000Z",
  "solar-eclipse-forecast-partial": "2022-10-20T11:00:00.000Z",
  "solar-eclipse-forecast-multiple": "2023-10-01T00:00:00.000Z",
  "lunar-eclipse-total": "2022-05-16T04:11:29.000Z",
  "lunar-eclipse-partial": "2008-08-16T21:10:06.000Z",
  "lunar-eclipse-horizon": "2015-04-04T12:00:15.000Z",
  "lunar-eclipse-forecast-total": "2022-05-13T04:00:00.000Z",
  "lunar-eclipse-2029": "2029-06-26T03:22:05.000Z",
} as const satisfies Record<VisualScenarioId, string>;

/**
 * LIB-056 diagnostic product times (Knoxville HUD). Default `c` is the near-new-Moon
 * solar-only reference. Production does not import this map.
 */
export const TWILIGHT_PRESENTATION_CASE_UTC = {
  a: "2026-08-21T00:57:00.000Z",
  b: "2026-08-24T04:34:00.000Z",
  c: "2026-09-09T03:53:00.000Z",
} as const;

export type TwilightPresentationCaseId = keyof typeof TWILIGHT_PRESENTATION_CASE_UTC;

/** DEV-only paused instants for Moon libration visual checks. Production does not import this map. */
export const MOON_LIBRATION_EPOCH_UTC = {
  diagonal: "2021-12-10T00:00:00.000Z",
  zero: "2021-08-03T00:00:00.000Z",
  lonEast: "2023-01-28T00:00:00.000Z",
  lonWest: "2020-04-01T00:00:00.000Z",
  latNorth: "2022-09-08T00:00:00.000Z",
  latSouth: "2020-07-25T00:00:00.000Z",
  new: "2021-07-10T00:00:00.000Z",
  quarter: "2022-10-03T00:00:00.000Z",
  full: "2021-09-21T00:00:00.000Z",
} as const;

export type MoonLibrationEpochId = keyof typeof MOON_LIBRATION_EPOCH_UTC;

/**
 * DEV-only 2022-05-16 total lunar eclipse stations for Moon-shadow / moonlight inspection.
 * Production does not import this map. Catalog contacts (symmetric about GE 04:11:29Z):
 * P1 01:32:08Z, U1 02:27:53Z, U2 03:29:02Z, U3 04:53:56Z, U4 05:55:05Z, P4 06:50:50Z.
 */
export const LUNAR_ECLIPSE_2022_PHASE_UTC = {
  pre: "2022-05-16T01:20:00.000Z",
  penumbral: "2022-05-16T02:00:00.000Z",
  partial: "2022-05-16T02:50:00.000Z",
  nearTotal: "2022-05-16T03:25:00.000Z",
  total: "2022-05-16T04:11:29.000Z",
  egress: "2022-05-16T05:20:00.000Z",
} as const;

export type LunarEclipsePhaseId = keyof typeof LUNAR_ECLIPSE_2022_PHASE_UTC;

/**
 * DEV-only 2029-06-26 total lunar eclipse stations (NASA GE 03:22:05Z).
 * P1 00:34:32Z, U1 01:32:20Z, U2 02:31:08Z, U3 04:13:02Z, U4 05:11:50Z, P4 06:09:38Z.
 * Zenith ≈ 23°S 50°W (near São Paulo). Production does not import this map.
 */
export const LUNAR_ECLIPSE_2029_STATION_UTC = {
  upcoming: "2029-06-25T18:00:00.000Z",
  preActive: "2029-06-26T00:29:32.000Z",
  early: "2029-06-26T00:50:00.000Z",
  deepPartial: "2029-06-26T02:20:00.000Z",
  total: "2029-06-26T03:22:05.000Z",
  egress: "2029-06-26T04:40:00.000Z",
  after: "2029-06-26T06:20:00.000Z",
} as const;

export type LunarEclipse2029StationId = keyof typeof LUNAR_ECLIPSE_2029_STATION_UTC;

/**
 * DEV-only 2017-08-21 total solar eclipse lifecycle stations.
 * Product UTCs (Knoxville EDT = UTC−4 wall labels in the originating playback):
 * upcoming 14:51Z, pre-central 15:56Z, early central 16:58Z, GE 18:25:29.700Z,
 * late central 18:48:44Z, post-central 20:21Z, after 21:10Z.
 * Visual-semantics A–F (Knoxville EDT captures): 14:42:59Z, 15:56:19Z, 17:05:58Z,
 * 17:52:57Z, 18:36:03Z, 19:55:15Z (`eclipseStation=stationA`…`stationF`).
 * Raster-boundary diagnostic stations (LIB-028): 15:39:02Z, 16:45:01Z, 17:06:33Z,
 * 19:22:59Z, 19:56:08Z (`rasterPreStart`…`rasterLate`).
 * Horizon/illumination stations (LIB-029): 14:30:00Z, 16:33:24Z, 17:10:15Z,
 * 19:22:26Z, 19:55:32Z (`horizonA`…`horizonE`) plus west 14:20–14:45Z and
 * east 19:40–20:05Z time steps.
 * Authority: global 15:46:43.920Z–20:58:49.700Z; central on Earth 16:49:13.920Z–20:01:43.920Z.
 * Production does not import this map.
 */
export const SOLAR_ECLIPSE_2017_STATION_UTC = {
  upcoming: "2017-08-21T14:51:00.000Z",
  preCentral: "2017-08-21T15:56:00.000Z",
  earlyCentral: "2017-08-21T16:58:00.000Z",
  ge: "2017-08-21T18:25:29.700Z",
  lateCentral: "2017-08-21T18:48:44.000Z",
  postCentral: "2017-08-21T20:21:00.000Z",
  after: "2017-08-21T21:10:00.000Z",
  /** Knoxville-captured visual-semantics sequence (EDT = UTC−4). Do not replace. */
  stationA: "2017-08-21T14:42:59.000Z",
  stationB: "2017-08-21T15:56:19.000Z",
  stationC: "2017-08-21T17:05:58.000Z",
  stationD: "2017-08-21T17:52:57.000Z",
  stationE: "2017-08-21T18:36:03.000Z",
  stationF: "2017-08-21T19:55:15.000Z",
  /** LIB-028 raster-boundary diagnostic times (Knoxville wall clock in the originating playback). */
  rasterPreStart: "2017-08-21T15:39:02.000Z",
  rasterWest: "2017-08-21T16:45:01.000Z",
  rasterMid: "2017-08-21T17:06:33.000Z",
  rasterEast: "2017-08-21T19:22:59.000Z",
  rasterLate: "2017-08-21T19:56:08.000Z",
  /** LIB-029 horizon/illumination Knoxville wall-clock stations (EDT = UTC−4). */
  horizonA: "2017-08-21T14:30:00.000Z",
  horizonB: "2017-08-21T16:33:24.000Z",
  horizonC: "2017-08-21T17:10:15.000Z",
  horizonD: "2017-08-21T19:22:26.000Z",
  horizonE: "2017-08-21T19:55:32.000Z",
  horizonWest1420: "2017-08-21T14:20:00.000Z",
  horizonWest1425: "2017-08-21T14:25:00.000Z",
  horizonWest1435: "2017-08-21T14:35:00.000Z",
  horizonWest1440: "2017-08-21T14:40:00.000Z",
  horizonWest1445: "2017-08-21T14:45:00.000Z",
  horizonEast1940: "2017-08-21T19:40:00.000Z",
  horizonEast1945: "2017-08-21T19:45:00.000Z",
  horizonEast1950: "2017-08-21T19:50:00.000Z",
  horizonEast1955: "2017-08-21T19:55:00.000Z",
  horizonEast2000: "2017-08-21T20:00:00.000Z",
  horizonEast2005: "2017-08-21T20:05:00.000Z",
} as const;

export type SolarEclipse2017StationId = keyof typeof SOLAR_ECLIPSE_2017_STATION_UTC;

/** Chromatic Köppen–Geiger substrate used by the readability scenario. */
export const READABILITY_BASE_MAP_ID = "equirect-world-climate-koppen-beck-v1";

export type VisualScenarioDefinition = {
  readonly id: VisualScenarioId;
  readonly startIsoUtc: string;
  readonly purpose: string;
  readonly buildConfig: () => LibrationConfigV2;
  /** Where the map starts, written as in the address. The whole Earth when absent. */
  readonly mapView?: string;
};

export type ResolveVisualScenarioInput = {
  readonly isDev: boolean;
  readonly search: string;
};

function buildLiveAircraftConfig(): LibrationConfigV2 {
  return withDemoAt(LIVE_AIRCRAFT_SCENARIO_UTC, (draft) => {
    draft.scene = applyLayerEnablementToScene(draft.scene, {
      liveAircraft: true,
      solarShading: true,
      grid: false,
      cityPins: false,
    });
  });
}

function recordedEquirects(id: string): readonly PreparedEquirectRasterView[] {
  switch (id) {
    case "clouds":
      return [buildCloudsPresentationPreparedEquirectView()];
    case "true-color-clouds":
      return [buildTrueColorCloudsScenarioView()];
    case "precipitation":
      return [buildPrecipitationScenarioView()];
    case "air-temperature":
      return [buildAirTemperatureScenarioView()];
    case "sea-temperature":
      return buildSeaScenarioViews(["seaTemperature", "seaIce"]);
    case "sea-warmer-colder":
      return buildSeaScenarioViews(["seaTemperatureAnomaly", "seaIce"]);
    case "fire-danger":
      return [buildLandRiskScenarioView("fireDanger")];
    case "drought":
      return [buildLandRiskScenarioView("drought")];
    default:
      return [];
  }
}

function isolateFromLiveNetworkData(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    globalCloudsIr: false,
    trueColorClouds: false,
    precipitation: false,
    airTemperature: false,
    seaTemperature: false,
    seaTemperatureAnomaly: false,
    seaIce: false,
    fireDanger: false,
    drought: false,
    aurora: false,
    volcanoes: false,
    floods: false,
    tropicalStorms: false,
    airPressure: false,
    wind: false,
    jetStream: false,
    waves: false,
    seaCurrents: false,
    wildfires: false,
    lightning: false,
    airQuality: false,
    satellites: false,
    earthquakes: false,
    orbitalTracks: false,
  });
  const scene = draft.scene;
  if (!scene) {
    return;
  }
  draft.scene = {
    ...scene,
    illumination: {
      ...scene.illumination,
      cloudParticipation: {
        ...scene.illumination.cloudParticipation,
        mode: "off",
      },
    },
  };
}

function showSatelliteGroups(
  scene: SceneConfig,
  shown: readonly SatelliteGroupId[],
): SceneConfig {
  const { groups } = satellitesPresentationFromScene(scene);
  return applySatellitesPresentationToScene(scene, {
    groups: Object.fromEntries(
      SATELLITE_GROUP_IDS.map((id) => [id, { ...groups[id], shown: shown.includes(id) }]),
    ),
  });
}

function withDemoAt(
  startIsoUtc: string,
  mutate?: (draft: LibrationConfigV2) => void,
): LibrationConfigV2 {
  const draft = defaultLibrationConfigV2();
  draft.data = {
    ...draft.data,
    mode: "demo",
    demoTime: {
      ...draft.data.demoTime,
      enabled: true,
      startIsoUtc,
    },
  };
  isolateFromLiveNetworkData(draft);
  mutate?.(draft);
  if (!draft.scene) {
    throw new Error("visual scenario: default config is missing scene");
  }
  const normalized = normalizeLibrationConfig(draft);
  assertIsNormalizedLibrationConfig(normalized);
  return normalized;
}

export const VISUAL_SCENARIOS: Record<VisualScenarioId, VisualScenarioDefinition> = {
  baseline: {
    id: "baseline",
    startIsoUtc: VISUAL_SCENARIO_UTC.baseline,
    purpose:
      "Representative default scene: layout, map composition, chrome, ordinary overlays.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC.baseline),
  },
  terminator: {
    id: "terminator",
    startIsoUtc: VISUAL_SCENARIO_UTC.terminator,
    purpose:
      "Equinox 12:00 UTC so the solar terminator and twilight are geographically prominent.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.terminator, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, { solarShading: true });
      }),
  },
  night: {
    id: "night",
    startIsoUtc: VISUAL_SCENARIO_UTC.night,
    purpose:
      "Winter-solstice 06:00 UTC (subsolar near 90°E) with the Americas in night so emissive lights and dark-side composition are visible.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.night, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, { solarShading: true });
      }),
  },
  zoomed: {
    id: "zoomed",
    startIsoUtc: VISUAL_SCENARIO_UTC.zoomed,
    purpose:
      "Europe at 6× as the Sun rises over it: terrain and city lights at full detail, the terminator, and a corner where four detail tiles meet at 45° N, 0° E.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.zoomed, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, { solarShading: true });
      }),
    mapView: "zoom=6&at=45,9",
  },
  "twilight-presentation": {
    id: "twilight-presentation",
    startIsoUtc: VISUAL_SCENARIO_UTC["twilight-presentation"],
    purpose:
      "LIB-056 solar night-veil presentation: full-world solar shading at a documented Knoxville product time. Optional DEV twilightCase=a|b|c and nightVeilCurve=smootherstep|linearSmooth|twilightAnchored|smoothstep.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["twilight-presentation"], applyTwilightPresentationScene),
  },
  readability: {
    id: "readability",
    startIsoUtc: VISUAL_SCENARIO_UTC.readability,
    purpose:
      "Dense overlays on a chromatic climate substrate for label, contrast, and chrome/scene interaction checks.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.readability, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          grid: true,
          cityPins: true,
          subsolarMarker: true,
          sublunarMarker: true,
          solarShading: true,
          solarAnalemma: true,
        });
        if (draft.scene) {
          draft.scene = {
            ...draft.scene,
            baseMap: {
              ...draft.scene.baseMap,
              id: READABILITY_BASE_MAP_ID,
            },
          };
        }
      }),
  },
  "lunar-track": {
    id: "lunar-track",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-track"],
    purpose:
      "Sublunar ground track with past and future extents, Moon marker on, analemma off, for seam and alignment checks.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-track"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: true,
          sublunarMarker: true,
          lunarGroundTrack: true,
          solarAnalemma: false,
          cityPins: false,
        });
      }),
  },
  "lunar-locus": {
    id: "lunar-locus",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-locus"],
    purpose:
      "Production lunar locus overlay: Moon marker on, locus on, ground track off, analemma off.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC["lunar-locus"], applyLunarLocusScene),
  },
  "full-top-band": {
    id: "full-top-band",
    startIsoUtc: VISUAL_SCENARIO_UTC["full-top-band"],
    purpose: "The full top band: hour markers, tick marks and zone letters in rows of their own.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["full-top-band"], (draft) => {
        draft.chrome.layout.topBandStyle = "full";
        draft.chrome.layout.timezoneLetterRowVisible = true;
      }),
  },
  "lunar-horizon": {
    id: "lunar-horizon",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-horizon"],
    purpose:
      "Lunar horizon two days after first quarter: moonrise and moonset lines with names, and the tint where the Moon is up in a dark sky.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-horizon"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: true,
          sublunarMarker: true,
          lunarHorizon: true,
          cityPins: false,
        });
      }),
  },
  "time-zones": {
    id: "time-zones",
    startIsoUtc: VISUAL_SCENARIO_UTC["time-zones"],
    purpose:
      "Time zones in northern summer: borders where clocks differ, fainter edges at sea, offsets, and the credit.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["time-zones"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          timeZones: true,
          cityPins: false,
        });
      }),
  },
  "civil-dates": {
    id: "civil-dates",
    startIsoUtc: VISUAL_SCENARIO_UTC["civil-dates"],
    purpose: "Dates: the date line, midnight by the clock in Asia, the date on each side, and the tint.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["civil-dates"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          civilDates: true,
          cityPins: false,
        });
      }),
  },
  "solar-noon-midnight": {
    id: "solar-noon-midnight",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-noon-midnight"],
    purpose: "All three Time layers together: solar noon and midnight over time zones and dates.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-noon-midnight"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          timeZones: true,
          civilDates: true,
          solarMeridians: true,
          cityPins: false,
        });
      }),
  },
  "climate-bands": {
    id: "climate-bands",
    startIsoUtc: VISUAL_SCENARIO_UTC["climate-bands"],
    purpose: "Climate bands at the June solstice, with the Sun on the Tropic of Cancer.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["climate-bands"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          climateBands: true,
          cityPins: false,
        });
      }),
  },
  "twilight-lines": {
    id: "twilight-lines",
    startIsoUtc: VISUAL_SCENARIO_UTC["twilight-lines"],
    purpose: "Sunrise, sunset, and the ends of each twilight with their names, and the gray line tinted.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["twilight-lines"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          twilightLines: true,
        });
        draft.scene = applyTwilightLinesPresentationToScene(draft.scene, { showTint: true });
      }),
  },
  "season-lines": {
    id: "season-lines",
    startIsoUtc: VISUAL_SCENARIO_UTC["season-lines"],
    purpose: "Today's day and night line beside those of the solstices and equinoxes, in early May.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["season-lines"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          seasonLines: true,
        });
      }),
  },
  "day-length": {
    id: "day-length",
    startIsoUtc: VISUAL_SCENARIO_UTC["day-length"],
    purpose: "Lines of equal daylight in July: the Sun does not set in the far north.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["day-length"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          dayLength: true,
        });
      }),
  },
  "tidal-pull": {
    id: "tidal-pull",
    startIsoUtc: VISUAL_SCENARIO_UTC["tidal-pull"],
    purpose: "The pull of the tide with Sun and Moon in line, at the solar eclipse of August 2026.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["tidal-pull"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          tidalPull: true,
        });
      }),
  },
  "locator-grid": {
    id: "locator-grid",
    startIsoUtc: VISUAL_SCENARIO_UTC["locator-grid"],
    purpose: "The locator grid over Europe, near enough for the squares to have names.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["locator-grid"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          locatorGrid: true,
        });
      }),
    mapView: "zoom=8&at=49,10",
  },
  "ocean-currents": {
    id: "ocean-currents",
    startIsoUtc: VISUAL_SCENARIO_UTC["ocean-currents"],
    purpose: "Ocean currents with their names, the Atlantic and the Americas by day.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["ocean-currents"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          oceanCurrents: true,
          cityPins: false,
        });
      }),
  },
  "tectonic-plates": {
    id: "tectonic-plates",
    startIsoUtc: VISUAL_SCENARIO_UTC["tectonic-plates"],
    purpose: "Tectonic plates with their names, the Pacific and East Asia by day.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["tectonic-plates"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          tectonicPlates: true,
          cityPins: false,
        });
      }),
  },
  "country-borders": {
    id: "country-borders",
    startIsoUtc: VISUAL_SCENARIO_UTC["country-borders"],
    purpose: "Country borders, dashed where disputed, in daylight and at night.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["country-borders"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          countryBorders: true,
          cityPins: false,
        });
      }),
  },
  "city-labels": {
    id: "city-labels",
    startIsoUtc: VISUAL_SCENARIO_UTC["city-labels"],
    purpose: "City names across the world, clear of each other and of the names of the pins.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["city-labels"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          cityLabels: true,
          cityPins: true,
        });
      }),
  },
  "opposite-points": {
    id: "opposite-points",
    startIsoUtc: VISUAL_SCENARIO_UTC["opposite-points"],
    purpose: "Rings at the places straight through the Earth from the pins.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["opposite-points"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          opposites: true,
          cityPins: true,
        });
        draft.pins.custom = [
          { id: "h", label: "Hamilton", latitude: -37.8, longitude: 175.3, enabled: true },
        ];
      }),
  },
  "flight-routes": {
    id: "flight-routes",
    startIsoUtc: VISUAL_SCENARIO_UTC["flight-routes"],
    purpose: "Flight routes of 2019 between the best connected cities, with their names and the credit.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["flight-routes"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          flightRoutes: true,
          cityPins: false,
        });
      }),
  },
  "shipping-lanes": {
    id: "shipping-lanes",
    startIsoUtc: VISUAL_SCENARIO_UTC["shipping-lanes"],
    purpose: "Shipping lanes in three widths, with the names of straits and canals.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["shipping-lanes"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          shippingLanes: true,
          cityPins: false,
        });
      }),
  },
  "own-routes": {
    id: "own-routes",
    startIsoUtc: VISUAL_SCENARIO_UTC["own-routes"],
    purpose: "Routes from pin to pin: over the date line, both hemispheres, and one with three stops.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["own-routes"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          routes: true,
          cityPins: true,
        });
        draft.pins.routes = [
          { id: "a", label: "", stopIds: ["city.nyc", "city.tokyo"], enabled: true },
          { id: "b", label: "", stopIds: ["city.sydney", "city.sao_paulo"], enabled: true },
          {
            id: "c",
            label: "By way of Cairo",
            stopIds: ["city.london", "city.cairo", "city.mumbai"],
            enabled: true,
          },
        ];
      }),
  },
  "moon-libration": {
    id: "moon-libration",
    startIsoUtc: VISUAL_SCENARIO_UTC["moon-libration"],
    purpose:
      "Production Moon glyph with optical-libration ring; observer-oriented by default. Optional DEV librationEpoch, observerCity, librationOrientation, librationStyle.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC["moon-libration"], applyMoonLibrationScene),
  },
  "iss-presentation": {
    id: "iss-presentation",
    startIsoUtc: VISUAL_SCENARIO_UTC["iss-presentation"],
    purpose:
      "DEV-only ISS overlay from a recorded TLE at a frozen UTC so Space objects presentation controls can be exercised without CelesTrak. Not a production live fallback.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC["iss-presentation"], applyIssPresentationScene),
  },
  "earthquake-presentation": {
    id: "earthquake-presentation",
    startIsoUtc: VISUAL_SCENARIO_UTC["earthquake-presentation"],
    purpose:
      "DEV-only earthquake overlay from recorded USGS-shaped points at a frozen UTC so Layers → Earthquakes filters can be exercised without USGS. Fixture origin; never labeled live.",
    buildConfig: () =>
      withDemoAt(
        VISUAL_SCENARIO_UTC["earthquake-presentation"],
        applyEarthquakePresentationScene,
      ),
  },
  "earthquakes-month": {
    id: "earthquakes-month",
    startIsoUtc: VISUAL_SCENARIO_UTC["earthquakes-month"],
    purpose:
      "The 2,154 earthquakes of magnitude 2.5 and up of December 2026: older ones fainter, and colored by depth.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["earthquakes-month"], (draft) => {
        applyEarthquakePresentationScene(draft);
        draft.scene = applyEarthquakePresentationToScene(draft.scene, { maxAge: "30d" });
      }),
  },
  clouds: {
    id: "clouds",
    startIsoUtc: VISUAL_SCENARIO_UTC.clouds,
    purpose:
      "DEV-only Clouds overlay from a recorded IR-derived PNG at a frozen mosaic TIME so Layers → Weather can be exercised without GIBS. Fixture origin; never labeled live.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC.clouds, applyCloudsPresentationScene),
  },
  "true-color-clouds": {
    id: "true-color-clouds",
    startIsoUtc: VISUAL_SCENARIO_UTC["true-color-clouds"],
    purpose: "The Earth as five satellites saw it on 30 December 2026 at 14:00 UTC, by day and by night.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["true-color-clouds"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          trueColorClouds: true,
          cityPins: false,
        });
      }),
  },
  precipitation: {
    id: "precipitation",
    startIsoUtc: VISUAL_SCENARIO_UTC.precipitation,
    purpose: "Rain and snow from a recorded NASA image, over day and night.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.precipitation, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          precipitation: true,
          cityPins: false,
        });
      }),
  },
  "air-temperature": {
    id: "air-temperature",
    startIsoUtc: VISUAL_SCENARIO_UTC["air-temperature"],
    purpose: "How warm the air was on 1 January 2027 at 18:00 UTC: winter in the north, over day and night.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["air-temperature"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          airTemperature: true,
          cityPins: false,
        });
      }),
  },
  "air-pressure": {
    id: "air-pressure",
    startIsoUtc: VISUAL_SCENARIO_UTC["air-pressure"],
    purpose: "Air pressure on 1 January 2027 at 18:00 UTC: lines, highs, and lows, with deep lows in the North Pacific and around Antarctica.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["air-pressure"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          airPressure: true,
          cityPins: true,
        });
      }),
  },
  wind: {
    id: "wind",
    startIsoUtc: VISUAL_SCENARIO_UTC.wind,
    purpose: "Wind near the ground on 1 January 2027 at 18:00 UTC, with its arrows stopped on their way: storms in the North Pacific and around Antarctica, calm near the equator.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.wind, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          wind: true,
          cityPins: false,
        });
      }),
  },
  "jet-stream": {
    id: "jet-stream",
    startIsoUtc: VISUAL_SCENARIO_UTC["jet-stream"],
    purpose: "The jet stream on 1 January 2027 at 18:00 UTC, as arrows that do not move.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["jet-stream"], (draft) => {
        draft.scene = applyFlowPresentationToScene(
          applyLayerEnablementToScene(draft.scene, {
            solarShading: true,
            grid: false,
            jetStream: true,
            cityPins: true,
          }),
          "jetStream",
          { isMoving: false },
        );
      }),
  },
  waves: {
    id: "waves",
    startIsoUtc: VISUAL_SCENARIO_UTC.waves,
    purpose: "Waves on 1 January 2027 at 18:00 UTC: up to 9 m in the North Pacific, high around Antarctica, and none under the ice.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.waves, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          waves: true,
          cityPins: false,
        });
      }),
  },
  "sea-currents": {
    id: "sea-currents",
    startIsoUtc: VISUAL_SCENARIO_UTC["sea-currents"],
    purpose: "Currents of the sea on 1 January 2027 at 18:00 UTC: the Gulf Stream, the Kuroshio, the Agulhas with its eddies, and those along the equator.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["sea-currents"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          seaCurrents: true,
          cityPins: false,
        });
      }),
  },
  "fire-danger": {
    id: "fire-danger",
    startIsoUtc: VISUAL_SCENARIO_UTC["fire-danger"],
    purpose: "Fire danger on 25 July 2024: strong in the western USA, southern Africa, and Central Asia, clear where it was low.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["fire-danger"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          fireDanger: true,
          cityPins: false,
        });
      }),
  },
  drought: {
    id: "drought",
    startIsoUtc: VISUAL_SCENARIO_UTC["drought"],
    purpose: "Where drought was likely to harm crops in the ten days from 21 July 2024.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["drought"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          drought: true,
          cityPins: false,
        });
      }),
  },
  "sea-temperature": {
    id: "sea-temperature",
    startIsoUtc: VISUAL_SCENARIO_UTC["sea-temperature"],
    purpose: "How warm the sea was on 31 December 2026, and its ice, over day and night.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["sea-temperature"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          seaTemperature: true,
          seaIce: true,
          cityPins: false,
        });
      }),
  },
  "sea-warmer-colder": {
    id: "sea-warmer-colder",
    startIsoUtc: VISUAL_SCENARIO_UTC["sea-warmer-colder"],
    purpose:
      "Where the sea was warmer or colder than usual on 31 December 2026, with a strong El Niño in the eastern Pacific, and its ice.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["sea-warmer-colder"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          seaTemperatureAnomaly: true,
          seaIce: true,
          cityPins: false,
        });
      }),
  },
  volcanoes: {
    id: "volcanoes",
    startIsoUtc: VISUAL_SCENARIO_UTC.volcanoes,
    purpose: "The volcanoes erupting on one day, by NASA's list, along the plate boundaries.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.volcanoes, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          tectonicPlates: true,
          volcanoes: true,
          cityPins: false,
        });
      }),
  },
  "volcanoes-resting": {
    id: "volcanoes-resting",
    startIsoUtc: VISUAL_SCENARIO_UTC["volcanoes-resting"],
    purpose: "All volcanoes of the world, small, under those erupting on one day.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["volcanoes-resting"], (draft) => {
        draft.scene = applyVolcanoesPresentationToScene(
          applyLayerEnablementToScene(draft.scene, {
            solarShading: true,
            grid: false,
            volcanoes: true,
            cityPins: false,
          }),
          { showResting: true },
        );
      }),
  },
  floods: {
    id: "floods",
    startIsoUtc: VISUAL_SCENARIO_UTC.floods,
    purpose:
      "The floods of one day in July 2021, by the list of GDACS: severe ones in China and India, a serious one in Afghanistan, and smaller ones.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.floods, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          floods: true,
          cityPins: false,
        });
      }),
  },
  wildfires: {
    id: "wildfires",
    startIsoUtc: VISUAL_SCENARIO_UTC.wildfires,
    purpose:
      "The fires satellites saw in one day of September 2024, thinned: great ones in Brazil and Bolivia, and thousands of small ones in Africa.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.wildfires, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          wildfires: true,
          cityPins: false,
        });
      }),
  },
  lightning: {
    id: "lightning",
    startIsoUtc: VISUAL_SCENARIO_UTC.lightning,
    purpose:
      "Half an hour of lightning in January 2027, when it is summer in the south: storms over Africa, Brazil, Indonesia, and northern Australia, and older bolts that fade.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.lightning, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          lightning: true,
          cityPins: false,
        });
      }),
  },
  "air-quality": {
    id: "air-quality",
    startIsoUtc: VISUAL_SCENARIO_UTC["air-quality"],
    purpose:
      "The air at great cities on 2 January 2027, as Open-Meteo gave it: off the scale in Riyadh, bad in northern India and eastern China.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["air-quality"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          airQuality: true,
        });
      }),
  },
  satellites: {
    id: "satellites",
    startIsoUtc: VISUAL_SCENARIO_UTC.satellites,
    purpose:
      "Tiangong and Hubble from orbits recorded on 1 January 2027, each with its next orbit and the area it can be seen from, and weather satellites.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.satellites, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          satellites: true,
          cityPins: false,
        });
        draft.scene = showSatelliteGroups(draft.scene, ["tiangong", "hubble", "weather"]);
      }),
  },
  "satellites-all": {
    id: "satellites-all",
    startIsoUtc: VISUAL_SCENARIO_UTC["satellites-all"],
    purpose: "Every group of satellites at once, each satellite with its area: the most that can be drawn.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["satellites-all"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          satellites: true,
          cityPins: false,
        });
        draft.scene = applySatellitesPresentationToScene(
          showSatelliteGroups(draft.scene, SATELLITE_GROUP_IDS),
          { areas: "all" },
        );
      }),
  },
  "tropical-storms": {
    id: "tropical-storms",
    startIsoUtc: VISUAL_SCENARIO_UTC["tropical-storms"],
    purpose:
      "Three storms of 8 October 2024, Milton at category 4 among them: the way they came, the official forecast, the 51 possible paths, and storms that may form.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["tropical-storms"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          tropicalStorms: true,
          cityPins: false,
        });
      }),
  },
  "live-flight": {
    id: "live-flight",
    startIsoUtc: VISUAL_SCENARIO_UTC["live-flight"],
    purpose:
      "A recorded flight from New York, south of Ireland, with a dashed way over the ocean where no receiver heard it.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["live-flight"], (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, { liveFlight: true, grid: false });
      }),
  },
  "live-aircraft": {
    id: "live-aircraft",
    startIsoUtc: VISUAL_SCENARIO_UTC["live-aircraft"],
    purpose: "Eight thousand made-up aircraft over the whole world, by altitude.",
    buildConfig: buildLiveAircraftConfig,
  },
  "live-aircraft-near": {
    id: "live-aircraft-near",
    startIsoUtc: VISUAL_SCENARIO_UTC["live-aircraft-near"],
    purpose: "The same made-up aircraft over the North Atlantic at 8×: their shapes, and their call signs.",
    buildConfig: buildLiveAircraftConfig,
    mapView: "zoom=8&at=51,-36",
  },
  aurora: {
    id: "aurora",
    startIsoUtc: VISUAL_SCENARIO_UTC.aurora,
    purpose:
      "A recorded aurora forecast: the northern oval glows, the southern one lies in the polar day and does not.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC.aurora, (draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, {
          solarShading: true,
          grid: false,
          aurora: true,
          cityPins: false,
        });
      }),
  },
  "planetary-objects": {
    id: "planetary-objects",
    startIsoUtc: VISUAL_SCENARIO_UTC["planetary-objects"],
    purpose:
      "Planets master on with Mercury through Neptune plus Pluto enabled at a frozen UTC so Space objects planetary glyphs, tracks, and loci can be inspected. Offline ephemeris; not a live feed.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC["planetary-objects"], applyPlanetaryObjectsScene),
  },
  "milky-way": {
    id: "milky-way",
    startIsoUtc: VISUAL_SCENARIO_UTC["milky-way"],
    purpose:
      "Milky Way master on at a frozen UTC so the Galactic-plane zenith ribbon, band, ribs, and Galactic center can be inspected. Offline IAU geometry; not a star field.",
    buildConfig: () => withDemoAt(VISUAL_SCENARIO_UTC["milky-way"], applyMilkyWayScene),
  },
  "solar-eclipse-total": {
    id: "solar-eclipse-total",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-total"],
    purpose:
      "Production solar eclipse overlay at 2024 Apr 08 greatest eclipse (total), including the live alignment beam.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-total"], applySolarEclipseLiveScene),
  },
  "solar-eclipse-annular": {
    id: "solar-eclipse-annular",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-annular"],
    purpose: "Production solar eclipse overlay at 2023 Oct 14 greatest eclipse (annular).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-annular"], applySolarEclipseLiveScene),
  },
  "solar-eclipse-partial": {
    id: "solar-eclipse-partial",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-partial"],
    purpose: "Production solar eclipse overlay at 2022 Oct 25 greatest eclipse (partial-only).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-partial"], applySolarEclipseLiveScene),
  },
  "solar-eclipse-dateline": {
    id: "solar-eclipse-dateline",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-dateline"],
    purpose: "Production solar eclipse overlay at 2016 Mar 09 (Pacific / dateline-adjacent total).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-dateline"], applySolarEclipseLiveScene),
  },
  "solar-eclipse-2017": {
    id: "solar-eclipse-2017",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-2017"],
    purpose:
      "2017 Aug 21 total solar eclipse lifecycle (7-day horizon). Default GE; optional DEV eclipseStation. Showcase: Extra Large Moon, Event labels off, Dramatic alignment, Large ground marker.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-2017"], applySolarEclipse2017Scene),
  },
  "solar-eclipse-forecast": {
    id: "solar-eclipse-forecast",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-forecast"],
    purpose:
      "Upcoming 2024 Apr 08 total solar eclipse five days before greatest eclipse (7-day forecast horizon).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-forecast"], applySolarEclipseForecastScene),
  },
  "solar-eclipse-forecast-annular": {
    id: "solar-eclipse-forecast-annular",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-forecast-annular"],
    purpose: "Upcoming 2023 Oct 14 annular solar eclipse five days before greatest eclipse.",
    buildConfig: () =>
      withDemoAt(
        VISUAL_SCENARIO_UTC["solar-eclipse-forecast-annular"],
        applySolarEclipseForecastScene,
      ),
  },
  "solar-eclipse-forecast-partial": {
    id: "solar-eclipse-forecast-partial",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-forecast-partial"],
    purpose: "Upcoming 2022 Oct 25 partial-only solar eclipse (no fabricated central corridor).",
    buildConfig: () =>
      withDemoAt(
        VISUAL_SCENARIO_UTC["solar-eclipse-forecast-partial"],
        applySolarEclipseForecastScene,
      ),
  },
  "solar-eclipse-forecast-multiple": {
    id: "solar-eclipse-forecast-multiple",
    startIsoUtc: VISUAL_SCENARIO_UTC["solar-eclipse-forecast-multiple"],
    purpose: "365-day forecast horizon containing more than one upcoming solar eclipse.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["solar-eclipse-forecast-multiple"], (draft) => {
        applySolarEclipseForecastScene(draft, 365);
      }),
  },
  "lunar-eclipse-total": {
    id: "lunar-eclipse-total",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-eclipse-total"],
    purpose: "Production lunar eclipse overlay at NASA 2022 May 16 greatest eclipse (total).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-eclipse-total"], applyLunarEclipseLiveScene),
  },
  "lunar-eclipse-partial": {
    id: "lunar-eclipse-partial",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-eclipse-partial"],
    purpose: "Production lunar eclipse overlay at NASA 2008 Aug 16 greatest eclipse (partial).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-eclipse-partial"], applyLunarEclipseLiveScene),
  },
  "lunar-eclipse-horizon": {
    id: "lunar-eclipse-horizon",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-eclipse-horizon"],
    purpose:
      "Production lunar eclipse overlay at NASA 2015 Apr 04 greatest eclipse (dateline zenith).",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-eclipse-horizon"], applyLunarEclipseLiveScene),
  },
  "lunar-eclipse-forecast-total": {
    id: "lunar-eclipse-forecast-total",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-eclipse-forecast-total"],
    purpose:
      "Upcoming 2022 May 16 total lunar eclipse three days before greatest eclipse (7-day forecast horizon).",
    buildConfig: () =>
      withDemoAt(
        VISUAL_SCENARIO_UTC["lunar-eclipse-forecast-total"],
        applyLunarEclipseForecastScene,
      ),
  },
  "lunar-eclipse-2029": {
    id: "lunar-eclipse-2029",
    startIsoUtc: VISUAL_SCENARIO_UTC["lunar-eclipse-2029"],
    purpose:
      "June 2029 total lunar eclipse (NASA 2029 Jun 26 GE). Optional DEV eclipseStation=upcoming|preActive|early|deepPartial|total|egress|after.",
    buildConfig: () =>
      withDemoAt(VISUAL_SCENARIO_UTC["lunar-eclipse-2029"], applyLunarEclipse2029Scene),
  },
};

function applyTwilightPresentationScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, { solarShading: true, grid: true });
  draft.chrome = {
    ...draft.chrome,
    displayTime: {
      ...draft.chrome.displayTime,
      topBandAnchor: { mode: "fixedCity", cityId: "city.knoxville" },
    },
  };
}

function applyLunarLocusScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    sublunarMarker: true,
    lunarGroundTrack: false,
    lunarLocus: true,
    solarAnalemma: false,
    cityPins: false,
  });
}

function applyMoonLibrationScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    sublunarMarker: true,
    lunarGroundTrack: false,
    lunarLocus: false,
    solarAnalemma: false,
    cityPins: false,
  });
}

function applyIssPresentationScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    orbitalTracks: true,
    cityPins: false,
    solarAnalemma: false,
  });
}

function applyEarthquakePresentationScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    earthquakes: true,
    cityPins: false,
    solarAnalemma: false,
  });
}

function applyCloudsPresentationScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    globalCloudsIr: true,
    cityPins: false,
    solarAnalemma: false,
  });
}

function applyPlanetaryObjectsScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    planetaryObjects: true,
    cityPins: false,
    solarAnalemma: false,
  });
  if (draft.scene) {
    draft.scene = applyPlanetaryObjectsPresentationToScene(draft.scene, {
      bodies: {
        mercury: { enabled: true },
        venus: { enabled: true },
        mars: { enabled: true },
        jupiter: { enabled: true },
        saturn: { enabled: true },
        uranus: { enabled: true },
        neptune: { enabled: true },
        pluto: { enabled: true },
      },
    });
  }
}

function applyMilkyWayScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    milkyWay: true,
    cityPins: false,
    solarAnalemma: false,
    planetaryObjects: false,
    orbitalTracks: false,
  });
  if (draft.scene) {
    draft.scene = applyMilkyWayPresentationToScene(draft.scene, {
      planeEnabled: true,
      bandEnabled: true,
      bandWidth: "normal",
      ribsEnabled: true,
      galacticCenterEnabled: true,
      galacticCenterLabelEnabled: true,
      galacticAnticenterEnabled: false,
      emphasizeNightSide: true,
      visibilityContoursEnabled: true,
      contour30Enabled: true,
      contour45Enabled: true,
      contour60Enabled: true,
      contour75Enabled: true,
      contour0Enabled: false,
      emphasizeAstronomicalNight: true,
      viewingEventsEnabled: true,
      showViewingEventLabels: true,
      showViewingFootprint: true,
      eventLabelAdvanceHorizonId: "2d",
    });
  }
}

function applySolarEclipseScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    solarEclipse: true,
    subsolarMarker: true,
    sublunarMarker: true,
    lunarGroundTrack: false,
    lunarLocus: false,
    solarAnalemma: false,
    cityPins: false,
  });
}

function applySolarEclipseLiveScene(draft: LibrationConfigV2): void {
  applySolarEclipseScene(draft);
  if (draft.scene) {
    draft.scene = applySolarEclipsePresentationToScene(draft.scene, { forecastHorizonDays: 0 });
  }
}

function applySolarEclipseForecastScene(
  draft: LibrationConfigV2,
  forecastHorizonDays: 7 | 365 = 7,
): void {
  applySolarEclipseScene(draft);
  if (draft.scene) {
    draft.scene = applySolarEclipsePresentationToScene(draft.scene, { forecastHorizonDays });
  }
}

function applySolarEclipse2017Scene(draft: LibrationConfigV2): void {
  applySolarEclipseForecastScene(draft, 7);
  if (!draft.scene) {
    return;
  }
  draft.scene = applySublunarMarkerAppearanceToScene(draft.scene, { size: "extraLarge" });
  draft.scene = applySolarEclipsePresentationToScene(draft.scene, {
    liveGroundPositionSize: "large",
  });
  draft.scene = applyEclipseAlignmentPresentationToScene(draft.scene, { intensity: "dramatic" });
  draft.scene = applyEclipseInfoPresentationToScene(draft.scene, { labelsEnabled: false });
}

function applyLunarEclipseLiveScene(draft: LibrationConfigV2): void {
  draft.scene = applyLayerEnablementToScene(draft.scene, {
    solarShading: true,
    grid: true,
    lunarEclipse: true,
    subsolarMarker: true,
    sublunarMarker: true,
    lunarGroundTrack: false,
    lunarLocus: false,
    solarAnalemma: false,
    cityPins: true,
  });
}

function applyLunarEclipseForecastScene(
  draft: LibrationConfigV2,
  forecastHorizonDays: 0 | 1 | 3 | 7 | 14 | 30 | 90 | 365 = 7,
): void {
  applyLunarEclipseLiveScene(draft);
  if (draft.scene) {
    draft.scene = applyLunarEclipsePresentationToScene(draft.scene, { forecastHorizonDays });
  }
}

function applyLunarEclipse2029Scene(draft: LibrationConfigV2): void {
  applyLunarEclipseForecastScene(draft, 7);
  if (draft.scene) {
    draft.scene = applyEclipseInfoPresentationToScene(draft.scene, { labelsEnabled: true });
  }
}

function parseForecastHorizonDays(
  raw: string | null,
): 0 | 1 | 3 | 7 | 14 | 30 | 90 | 365 | null {
  if (raw === null || raw === "") {
    return null;
  }
  const n = Number(raw);
  if (n === 0 || n === 1 || n === 3 || n === 7 || n === 14 || n === 30 || n === 90 || n === 365) {
    return n;
  }
  return null;
}

function parseSearchParams(search: string): URLSearchParams {
  const trimmed = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(trimmed);
}

export function parseLunarLocusEpochId(raw: string | null): LunarLocusEpochId {
  if (raw === "standstill" || raw === "minor" || raw === "baseline" || raw === "recent") {
    return raw;
  }
  return "recent";
}

export function parseMoonLibrationEpochId(raw: string | null): MoonLibrationEpochId {
  if (raw && raw in MOON_LIBRATION_EPOCH_UTC) {
    return raw as MoonLibrationEpochId;
  }
  return "diagonal";
}

export function parseTwilightPresentationCaseId(raw: string | null): TwilightPresentationCaseId {
  if (raw && raw in TWILIGHT_PRESENTATION_CASE_UTC) {
    return raw as TwilightPresentationCaseId;
  }
  return "c";
}

export function parseLunarEclipsePhaseId(raw: string | null): LunarEclipsePhaseId | null {
  if (raw && raw in LUNAR_ECLIPSE_2022_PHASE_UTC) {
    return raw as LunarEclipsePhaseId;
  }
  return null;
}

export function parseSolarEclipse2017StationId(raw: string | null): SolarEclipse2017StationId | null {
  if (raw && raw in SOLAR_ECLIPSE_2017_STATION_UTC) {
    return raw as SolarEclipse2017StationId;
  }
  return null;
}

export function parseLunarEclipse2029StationId(raw: string | null): LunarEclipse2029StationId | null {
  if (raw && raw in LUNAR_ECLIPSE_2029_STATION_UTC) {
    return raw as LunarEclipse2029StationId;
  }
  return null;
}

/** DEV-only: catalog city id, or `none` to clear the reference-city observer. */
export function parseMoonLibrationObserverCityId(raw: string | null): "none" | string | null {
  if (raw === null || raw === "") {
    return null;
  }
  if (raw === "none") {
    return "none";
  }
  const direct = raw.startsWith("city.") ? raw : `city.${raw}`;
  const hyphen = direct.replace(/-/g, "_");
  if (REFERENCE_CITIES.some((c) => c.id === direct)) {
    return direct;
  }
  if (REFERENCE_CITIES.some((c) => c.id === hyphen)) {
    return hyphen;
  }
  return null;
}

export function isVisualScenarioId(id: string): id is VisualScenarioId {
  return (VISUAL_SCENARIO_IDS as readonly string[]).includes(id);
}

/**
 * Parse `?scenario=<id>` from a location search string.
 * Returns `null` when the parameter is absent (ordinary startup).
 */
export function parseVisualScenarioQuery(search: string): string | null {
  const trimmed = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(trimmed);
  if (!params.has("scenario")) {
    return null;
  }
  return params.get("scenario") ?? "";
}

/**
 * Pure resolver: DEV + known id → applied fixture; DEV + unknown/empty id → unknown;
 * non-DEV or absent param → inactive. Never silently substitutes another scenario.
 */
export function resolveVisualScenarioSession(
  input: ResolveVisualScenarioInput,
): VisualScenarioRuntime {
  if (!input.isDev) {
    return { kind: "inactive" };
  }
  const requested = parseVisualScenarioQuery(input.search);
  if (requested === null) {
    return { kind: "inactive" };
  }
  if (!isVisualScenarioId(requested)) {
    return { kind: "unknown", requestedId: requested };
  }
  if (requested === "twilight-presentation") {
    const params = parseSearchParams(input.search);
    const twilightCase = parseTwilightPresentationCaseId(params.get("twilightCase"));
    const startIsoUtc = TWILIGHT_PRESENTATION_CASE_UTC[twilightCase];
    return {
      kind: "applied",
      id: "twilight-presentation",
      startIsoUtc,
      config: withDemoAt(startIsoUtc, applyTwilightPresentationScene),
    };
  }
  if (requested === "milky-way") {
    const params = parseSearchParams(input.search);
    const startIsoUtc =
      params.get("mwEvent") === "active"
        ? "2026-08-20T02:27:16.000Z"
        : VISUAL_SCENARIO_UTC["milky-way"];
    const config = withDemoAt(startIsoUtc, applyMilkyWayScene);
    const eclipseObserver = parseMoonLibrationObserverCityId(params.get("observerCity"));
    const topBandAnchor =
      eclipseObserver === "none"
        ? ({ mode: "auto" } as const)
        : eclipseObserver !== null
          ? ({ mode: "fixedCity", cityId: eclipseObserver } as const)
          : config.chrome.displayTime.topBandAnchor;
    return {
      kind: "applied",
      id: "milky-way",
      startIsoUtc,
      config: {
        ...config,
        chrome: {
          ...config.chrome,
          displayTime: {
            ...config.chrome.displayTime,
            topBandAnchor,
          },
        },
      },
    };
  }
  if (requested === "lunar-locus") {
    const params = parseSearchParams(input.search);
    const epoch = parseLunarLocusEpochId(params.get("locusEpoch"));
    const startIsoUtc = LUNAR_LOCUS_EPOCH_UTC[epoch];
    return {
      kind: "applied",
      id: "lunar-locus",
      startIsoUtc,
      config: withDemoAt(startIsoUtc, applyLunarLocusScene),
    };
  }
  if (requested === "moon-libration") {
    const params = parseSearchParams(input.search);
    const epoch = parseMoonLibrationEpochId(params.get("librationEpoch"));
    const startIsoUtc = MOON_LIBRATION_EPOCH_UTC[epoch];
    const observerCity = parseMoonLibrationObserverCityId(params.get("observerCity"));
    const orientationRaw = params.get("librationOrientation");
    const styleRaw = params.get("librationStyle");
    return {
      kind: "applied",
      id: "moon-libration",
      startIsoUtc,
      config: withDemoAt(startIsoUtc, (draft) => {
        applyMoonLibrationScene(draft);
        if (observerCity === "none") {
          draft.chrome = {
            ...draft.chrome,
            displayTime: {
              ...draft.chrome.displayTime,
              topBandAnchor: { mode: "auto" },
            },
          };
        } else if (observerCity !== null) {
          draft.chrome = {
            ...draft.chrome,
            displayTime: {
              ...draft.chrome.displayTime,
              topBandAnchor: { mode: "fixedCity", cityId: observerCity },
            },
          };
        }
        if (
          draft.scene &&
          (orientationRaw === "map" ||
            orientationRaw === "observer" ||
            styleRaw === "ring" ||
            styleRaw === "crosshair")
        ) {
          draft.scene = applySublunarMarkerAppearanceToScene(draft.scene, {
            ...(orientationRaw === "map" || orientationRaw === "observer"
              ? { librationOrientation: orientationRaw }
              : {}),
            ...(styleRaw === "ring" || styleRaw === "crosshair"
              ? { librationStyle: styleRaw }
              : {}),
          });
        }
      }),
    };
  }
  if (requested === "lunar-eclipse-2029") {
    const params = parseSearchParams(input.search);
    const station = parseLunarEclipse2029StationId(params.get("eclipseStation"));
    const startIsoUtc = LUNAR_ECLIPSE_2029_STATION_UTC[station ?? "total"];
    const eclipseObserver = parseMoonLibrationObserverCityId(params.get("observerCity"));
    const horizonDays = parseForecastHorizonDays(params.get("horizon"));
    const config = withDemoAt(startIsoUtc, applyLunarEclipse2029Scene);
    const topBandAnchor =
      eclipseObserver === "none"
        ? ({ mode: "auto" } as const)
        : eclipseObserver !== null
          ? ({ mode: "fixedCity", cityId: eclipseObserver } as const)
          : config.chrome.displayTime.topBandAnchor;
    let scene = config.scene;
    if (scene && horizonDays !== null) {
      scene = applyLunarEclipsePresentationToScene(scene, { forecastHorizonDays: horizonDays });
    }
    return {
      kind: "applied",
      id: "lunar-eclipse-2029",
      startIsoUtc,
      config: {
        ...config,
        ...(scene ? { scene } : {}),
        chrome: {
          ...config.chrome,
          displayTime: {
            ...config.chrome.displayTime,
            topBandAnchor,
          },
        },
      },
    };
  }
  if (requested === "solar-eclipse-2017") {
    const params = parseSearchParams(input.search);
    const station = parseSolarEclipse2017StationId(params.get("eclipseStation"));
    const startIsoUtc = SOLAR_ECLIPSE_2017_STATION_UTC[station ?? "ge"];
    const eclipseObserver = parseMoonLibrationObserverCityId(params.get("observerCity"));
    const horizonDays = parseForecastHorizonDays(params.get("horizon"));
    const config = withDemoAt(startIsoUtc, applySolarEclipse2017Scene);
    const topBandAnchor =
      eclipseObserver === "none"
        ? ({ mode: "auto" } as const)
        : eclipseObserver !== null
          ? ({ mode: "fixedCity", cityId: eclipseObserver } as const)
          : config.chrome.displayTime.topBandAnchor;
    let scene = config.scene;
    if (scene && horizonDays !== null) {
      scene = applySolarEclipsePresentationToScene(scene, { forecastHorizonDays: horizonDays });
    }
    return {
      kind: "applied",
      id: "solar-eclipse-2017",
      startIsoUtc,
      config: {
        ...config,
        ...(scene ? { scene } : {}),
        chrome: {
          ...config.chrome,
          displayTime: {
            ...config.chrome.displayTime,
            topBandAnchor,
          },
        },
      },
    };
  }
  const definition = VISUAL_SCENARIOS[requested];
  const searchParams = parseSearchParams(input.search);
  const eclipseObserver =
    requested.startsWith("solar-eclipse-") ||
    requested.startsWith("lunar-eclipse-")
      ? parseMoonLibrationObserverCityId(searchParams.get("observerCity"))
      : null;
  const horizonDays =
    requested.startsWith("solar-eclipse-") || requested.startsWith("lunar-eclipse-")
      ? parseForecastHorizonDays(searchParams.get("horizon"))
      : null;
  const eclipsePhase =
    requested === "lunar-eclipse-total" ? parseLunarEclipsePhaseId(searchParams.get("eclipsePhase")) : null;
  if (eclipseObserver !== null || horizonDays !== null || eclipsePhase !== null) {
    const startIsoUtc = eclipsePhase
      ? LUNAR_ECLIPSE_2022_PHASE_UTC[eclipsePhase]
      : definition.startIsoUtc;
    const config = eclipsePhase
      ? withDemoAt(startIsoUtc, applyLunarEclipseLiveScene)
      : definition.buildConfig();
    const topBandAnchor =
      eclipseObserver === "none"
        ? ({ mode: "auto" } as const)
        : eclipseObserver !== null
          ? ({ mode: "fixedCity", cityId: eclipseObserver } as const)
          : config.chrome.displayTime.topBandAnchor;
    let scene = config.scene;
    if (scene && horizonDays !== null) {
      scene = requested.startsWith("lunar-eclipse-")
        ? applyLunarEclipsePresentationToScene(scene, { forecastHorizonDays: horizonDays })
        : applySolarEclipsePresentationToScene(scene, { forecastHorizonDays: horizonDays });
    }
    return {
      kind: "applied",
      id: definition.id,
      startIsoUtc,
      config: {
        ...config,
        ...(scene ? { scene } : {}),
        chrome: {
          ...config.chrome,
          displayTime: {
            ...config.chrome.displayTime,
            topBandAnchor,
          },
        },
      },
    };
  }
  return {
    kind: "applied",
    id: definition.id,
    startIsoUtc: definition.startIsoUtc,
    config: definition.buildConfig(),
    ...(definition.mapView ? { mapView: definition.mapView } : {}),
  };
}

/**
 * Apply the current location query as the process-local visual-scenario session.
 * Call once at DEV bootstrap, before mounting `<App />`.
 */
const FLOW_SCENARIOS: ReadonlySet<string> = new Set<VisualScenarioId>([
  "wind",
  "jet-stream",
  "waves",
  "sea-currents",
]);

export function applyVisualScenarioFromLocation(search: string): VisualScenarioRuntime {
  const session = resolveVisualScenarioSession({
    isDev: import.meta.env.DEV,
    search,
  });
  setVisualScenarioRuntime(session);
  setWorkingV2PersistenceSuppressed(session.kind === "applied");
  setVisualScenarioExtraOverlayBuilder(null);
  setVisualScenarioPreparedTracks(
    session.kind === "applied" && session.id === "iss-presentation"
      ? buildIssPresentationPreparedTracksView()
      : null,
  );
  setVisualScenarioPreparedPointFeatures(
    session.kind === "applied" && session.id === "earthquake-presentation"
      ? buildEarthquakePresentationPreparedPointFeaturesView()
      : session.kind === "applied" && session.id === "earthquakes-month"
        ? buildEarthquakesMonthScenarioView()
        : session.kind === "applied" &&
            (session.id === "volcanoes" || session.id === "volcanoes-resting")
          ? buildVolcanoesScenarioView()
          : session.kind === "applied" && session.id === "floods"
            ? buildFloodsScenarioView()
            : null,
  );
  setVisualScenarioPreparedEquirects(
    session.kind === "applied" ? recordedEquirects(session.id) : [],
  );
  setVisualScenarioPreparedScalarGrid(
    session.kind === "applied" && session.id === "aurora" ? buildAuroraScenarioView() : null,
  );
  setVisualScenarioSatellites(
    session.kind === "applied" && session.id.startsWith("satellites")
      ? buildSatellitesScenario
      : null,
  );
  setVisualScenarioAirPressure(
    session.kind === "applied" && session.id === "air-pressure" ? buildAirPressureScenario() : null,
  );
  setVisualScenarioFlow(
    session.kind === "applied" && FLOW_SCENARIOS.has(session.id)
      ? buildFlowScenario
      : null,
  );
  setVisualScenarioAirQuality(
    session.kind === "applied" && session.id === "air-quality" ? buildAirQualityScenario() : null,
  );
  setVisualScenarioLightning(
    session.kind === "applied" && session.id === "lightning" ? buildLightningScenario() : null,
  );
  setVisualScenarioWildfires(
    session.kind === "applied" && session.id === "wildfires" ? buildWildfiresScenario() : null,
  );
  setVisualScenarioStorms(
    session.kind === "applied" && session.id === "tropical-storms"
      ? buildTropicalStormsScenario()
      : null,
  );
  setVisualScenarioWatchedFlight(
    session.kind === "applied" && session.id === "live-flight" ? buildLiveFlightScenario() : null,
  );
  setVisualScenarioAircraft(
    session.kind === "applied" && session.id.startsWith("live-aircraft")
      ? buildLiveAircraftScenario()
      : null,
  );
  const curveId = parseNightVeilTransferId(parseSearchParams(search).get("nightVeilCurve"));
  setDevNightVeilTransferOverride(curveId);
  const params = parseSearchParams(search);
  const sectorDebugMode =
    session.kind !== "applied" ? parseCloudsSectorDebugMode(params.get("cloudsSectorDebug")) : null;
  const transferId =
    session.kind !== "applied" ? parseCloudsDisplayTransferId(params.get("cloudsTransfer")) : null;
  const gibsGrayId =
    session.kind !== "applied"
      ? parseGibsGrayInterpretationId(params.get("cloudsGibsGray"))
      : null;
  setDevGibsGrayInterpretationOverride(gibsGrayId);
  const ringCalibrationId =
    session.kind !== "applied"
      ? parseRingCalibrationId(params.get("cloudsRingCalibration"))
      : null;
  setDevRingCalibrationOverride(ringCalibrationId);
  if (sectorDebugMode === "canonical") {
    setDevCloudsDisplayTransferOverride("canonicalIR");
    setDevCloudsSectorDebugTint(null);
  } else if (sectorDebugMode === "gibsGray") {
    setDevCloudsDisplayTransferOverride("gibsGrayPath");
    setDevCloudsSectorDebugTint(null);
  } else {
    setDevCloudsDisplayTransferOverride(transferId);
    if (sectorDebugMode !== null) {
      setDevCloudsSectorDebugMode(sectorDebugMode);
      setDevCloudsSectorDebugTint(applyDevCloudsSectorDebugTint);
    } else {
      setDevCloudsSectorDebugTint(null);
    }
  }
  if (session.kind === "unknown") {
    console.error(
      `[libration] Unknown visual scenario "${session.requestedId}". Ordinary startup; the requested scenario was not applied.`,
    );
  }
  return session;
}
