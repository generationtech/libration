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

/** What the Config panel says about the live overlays, derived from the frame's prepared data. */

import {
  isSceneLayerEnabled,
  earthquakePresentationFromScene,
  satellitesPresentationFromScene,
  tropicalStormsPresentationFromScene,
  type SceneConfig,
} from "../config/v2/sceneConfig";
import {
  GLOBAL_CLOUDS_IR_SOURCE_ID,
  ISS_ORBITAL_TRACK_SOURCE_ID,
  USGS_EARTHQUAKES_SOURCE_ID,
  cloudsConfigStatusHint,
  earthquakeConfigStatusHint,
  issConfigStatusHint,
  issProvenanceFromPreparedTrack,
  originStampFromPreparedEquirect,
  originStampFromPreparedPointFeatures,
  resolveCloudsProvenance,
  resolveEarthquakeProvenance,
  type CloudsConfigStatusHint,
  type CloudsProvenance,
  type EarthquakeConfigStatusHint,
  type EarthquakeProvenance,
  type IssConfigStatusHint,
} from "../lifecycle";
import { resolveAuroraStatus, type AuroraStatus } from "../lifecycle/auroraStatus";
import { AURORA_FORECAST_SOURCE_ID } from "../lifecycle/dynamicScalarGridSourceCatalog";
import {
  AIR_TEMPERATURE_SOURCE_ID,
  COLOR_MAP_SOURCE_IDS,
  PRECIPITATION_SOURCE_ID,
  TRUE_COLOR_CLOUDS_SOURCE_ID,
} from "../lifecycle/dynamicEquirectSourceCatalog";
import {
  resolvePrecipitationStatus,
  type PrecipitationStatus,
} from "../lifecycle/precipitationStatus";
import {
  TRUE_COLOR_CLOUDS_STATUS_FIELDS,
  resolveTrueColorCloudsStatus,
  type TrueColorCloudsStatus,
} from "../lifecycle/trueColorCloudsStatus";
import { FLOODS_SOURCE_ID, VOLCANOES_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import {
  resolveTropicalStormStatus,
  type TropicalStormStatus,
} from "../lifecycle/tropicalStormStatus";
import { SATELLITE_SOURCE_IDS } from "../lifecycle/satelliteArchive";
import { resolveSatelliteStatus, type SatelliteStatus } from "../lifecycle/satelliteStatus";
import { shownSatelliteGroups } from "../core/satellitesPresentation";
import { AIR_PRESSURE_SOURCE_ID, FLOW_SOURCE_IDS } from "../lifecycle/weatherArchive";
import { AIR_QUALITY_SOURCE_IDS } from "../lifecycle/airQualityArchive";
import {
  AIR_QUALITY_STATUS_FIELDS,
  resolveAirQualityStatus,
  type AirQualityStatus,
} from "../lifecycle/airQualityStatus";
import { LIGHTNING_SOURCE_ID } from "../lifecycle/lightningArchive";
import {
  LIGHTNING_STATUS_FIELDS,
  resolveLightningStatus,
  type LightningStatus,
} from "../lifecycle/lightningStatus";
import { WILDFIRES_SOURCE_ID } from "../lifecycle/wildfireArchive";
import { resolveWildfireStatus, type WildfireStatus } from "../lifecycle/wildfireStatus";
import { TROPICAL_STORMS_SOURCE_ID } from "../lifecycle/tropicalStormArchive";
import { resolveFloodStatus, type FloodStatus } from "../lifecycle/floodStatus";
import {
  NO_WEATHER_STATUSES,
  resolveWeatherStatus,
  type WeatherStatuses,
} from "../lifecycle/weatherStatus";
import { resolveVolcanoStatus, type VolcanoStatus } from "../lifecycle/volcanoStatus";
import { WEATHER_MAP_KINDS } from "../lifecycle/weatherKinds";
import type { TimeContext } from "../layers/types";
import { COLOR_MAP_KINDS, type ColorMapKind } from "../core/colorMaps";
import type { FlowKind } from "../core/flow";
import { NO_COLOR_MAP_STATUSES, resolveColorMapStatus, type ColorMapStatuses } from "../lifecycle/colorMapStatus";
import type { ArchiveStatus } from "../lifecycle";
import { earthquakeMaxAgeMs } from "../core/earthquakePresentation";
import { earlierEarthquakeSources } from "../lifecycle/earthquakesEarlier";
import { NO_ARCHIVE_STATUSES, type ArchiveStatuses } from "./archiveStatus";

export type LiveDataStatus = {
  issHint: IssConfigStatusHint | null;
  earthquakeHint: EarthquakeConfigStatusHint | null;
  earthquakeProvenance: EarthquakeProvenance | null;
  cloudsHint: CloudsConfigStatusHint | null;
  cloudsProvenance: CloudsProvenance | null;
  /** Null while the layer is off, and while another time is shown than the forecast is for. */
  aurora: AuroraStatus | null;
  /** Null while the layer is off. */
  precipitation: PrecipitationStatus | null;
  trueColorClouds: TrueColorCloudsStatus | null;
  colorMaps: ColorMapStatuses;
  weather: WeatherStatuses;
  /** Likewise. */
  volcanoes: VolcanoStatus | null;
  /** Likewise. */
  floods: FloodStatus | null;
  /** Likewise. */
  tropicalStorms: TropicalStormStatus | null;
  /** Likewise. */
  wildfires: WildfireStatus | null;
  /** Likewise. */
  lightning: LightningStatus | null;
  /** Likewise. */
  airQuality: AirQualityStatus | null;
  /** Likewise. */
  satellites: SatelliteStatus | null;
  /** For the layers read from an archive because another time is shown. */
  archive: ArchiveStatuses;
};

export const NO_LIVE_DATA_STATUS: LiveDataStatus = {
  issHint: null,
  earthquakeHint: null,
  earthquakeProvenance: null,
  cloudsHint: null,
  cloudsProvenance: null,
  aurora: null,
  precipitation: null,
  trueColorClouds: null,
  colorMaps: NO_COLOR_MAP_STATUSES,
  weather: NO_WEATHER_STATUSES,
  volcanoes: null,
  floods: null,
  tropicalStorms: null,
  wildfires: null,
  lightning: null,
  airQuality: null,
  satellites: null,
  archive: NO_ARCHIVE_STATUSES,
};

export function resolveLiveDataStatus(
  time: TimeContext,
  scene: SceneConfig,
  liveEnough: boolean,
): LiveDataStatus {
  const data = time.dynamicDataLifecycle;
  const lifecycleState = (sourceId: Parameters<NonNullable<typeof data>["getLifecycleState"]>[0]) =>
    data?.getLifecycleState(sourceId).state ?? "idle";

  const iss = data?.getPreparedTracks(ISS_ORBITAL_TRACK_SOURCE_ID) ?? null;
  const issState = lifecycleState(ISS_ORBITAL_TRACK_SOURCE_ID);
  const issHint = issConfigStatusHint({
    enabled: isSceneLayerEnabled(scene, "orbitalTracks"),
    productTimeLiveEnough: liveEnough,
    lifecycleState: issState,
    provenance:
      iss &&
      issProvenanceFromPreparedTrack({
        tracks: iss.tracks,
        acquiredAtMs: iss.validTimeMs,
        productUtcMs: time.now,
        lifecycleState: issState,
      }),
  });

  const quakes = data?.getPreparedPointFeatures(USGS_EARTHQUAKES_SOURCE_ID) ?? null;
  const quakesState = lifecycleState(USGS_EARTHQUAKES_SOURCE_ID);
  const earthquakeProvenance =
    quakes &&
    resolveEarthquakeProvenance({
      originStamp: originStampFromPreparedPointFeatures(quakes),
      acquiredAtMs: quakes.acquiredAtMs,
      productUtcMs: time.now,
      lifecycleState: quakesState,
      versionId: quakes.versionId,
    });
  const earthquakeHint = earthquakeConfigStatusHint({
    enabled: isSceneLayerEnabled(scene, "earthquakes"),
    productTimeLiveEnough: liveEnough,
    lifecycleState: quakesState,
    provenance: earthquakeProvenance,
  });

  const clouds = data?.getPreparedEquirectRaster(GLOBAL_CLOUDS_IR_SOURCE_ID) ?? null;
  const cloudsState = lifecycleState(GLOBAL_CLOUDS_IR_SOURCE_ID);
  const cloudsProvenance =
    clouds &&
    resolveCloudsProvenance({
      originStamp: originStampFromPreparedEquirect(clouds),
      acquiredAtMs: clouds.acquiredAtMs,
      validTimeMs: clouds.validTimeMs,
      productUtcMs: time.now,
      lifecycleState: cloudsState,
      versionId: clouds.versionId,
      ...(clouds.coverageKind !== undefined ? { coverageKind: clouds.coverageKind } : {}),
      ...(clouds.cloudProviderKind !== undefined ? { providerKind: clouds.cloudProviderKind } : {}),
      ...(clouds.cloudComposite !== undefined ? { cloudComposite: clouds.cloudComposite } : {}),
    });
  const cloudsHint = cloudsConfigStatusHint({
    enabled: isSceneLayerEnabled(scene, "globalCloudsIr"),
    productTimeLiveEnough: liveEnough,
    lifecycleState: cloudsState,
    provenance: cloudsProvenance,
  });

  const aurora = isSceneLayerEnabled(scene, "aurora")
    ? resolveAuroraStatus(
        data?.getPreparedScalarGrid(AURORA_FORECAST_SOURCE_ID) ?? null,
        time.now,
        lifecycleState(AURORA_FORECAST_SOURCE_ID),
      )
    : null;

  const archiveStatus = (sourceId: string) => data?.getArchiveStatus?.(sourceId) ?? null;
  const precipitation = isSceneLayerEnabled(scene, "precipitation")
    ? resolvePrecipitationStatus(
        data?.getPreparedEquirectRaster(PRECIPITATION_SOURCE_ID) ?? null,
        archiveStatus(PRECIPITATION_SOURCE_ID),
        time.now,
      )
    : null;
  const trueColorClouds = isSceneLayerEnabled(scene, "trueColorClouds")
    ? resolveTrueColorCloudsStatus(
        data?.getPreparedEquirectRaster(TRUE_COLOR_CLOUDS_SOURCE_ID) ?? null,
        archiveStatus(TRUE_COLOR_CLOUDS_SOURCE_ID),
        time.now,
      )
    : null;
  const colorMapStatus = (kind: ColorMapKind) =>
    isSceneLayerEnabled(scene, kind)
      ? resolveColorMapStatus(
          kind,
          data?.getPreparedEquirectRaster(COLOR_MAP_SOURCE_IDS[kind]) ?? null,
          archiveStatus(COLOR_MAP_SOURCE_IDS[kind]),
          time.now,
        )
      : null;
  const colorMaps: ColorMapStatuses = {
    seaTemperature: colorMapStatus("seaTemperature"),
    seaTemperatureAnomaly: colorMapStatus("seaTemperatureAnomaly"),
    seaIce: colorMapStatus("seaIce"),
    fireDanger: colorMapStatus("fireDanger"),
    drought: colorMapStatus("drought"),
  };
  const flowStatus = (kind: FlowKind) =>
    isSceneLayerEnabled(scene, kind)
      ? resolveWeatherStatus(
          data?.getPreparedFlow?.(kind) ?? null,
          archiveStatus(FLOW_SOURCE_IDS[kind]),
          time.now,
        )
      : null;
  const weather: WeatherStatuses = {
    airTemperature: isSceneLayerEnabled(scene, "airTemperature")
      ? resolveWeatherStatus(
          data?.getPreparedEquirectRaster(AIR_TEMPERATURE_SOURCE_ID) ?? null,
          archiveStatus(AIR_TEMPERATURE_SOURCE_ID),
          time.now,
        )
      : null,
    airPressure: isSceneLayerEnabled(scene, "airPressure")
      ? resolveWeatherStatus(
          data?.getPreparedAirPressure?.() ?? null,
          archiveStatus(AIR_PRESSURE_SOURCE_ID),
          time.now,
        )
      : null,
    wind: flowStatus("wind"),
    jetStream: flowStatus("jetStream"),
    waves: flowStatus("waves"),
    seaCurrents: flowStatus("seaCurrents"),
  };
  const volcanoes = isSceneLayerEnabled(scene, "volcanoes")
    ? resolveVolcanoStatus(
        data?.getPreparedPointFeatures(VOLCANOES_SOURCE_ID) ?? null,
        archiveStatus(VOLCANOES_SOURCE_ID),
        time.now,
      )
    : null;
  const floods = isSceneLayerEnabled(scene, "floods")
    ? resolveFloodStatus(
        data?.getPreparedPointFeatures(FLOODS_SOURCE_ID) ?? null,
        archiveStatus(FLOODS_SOURCE_ID),
        time.now,
      )
    : null;
  const wildfires = isSceneLayerEnabled(scene, "wildfires")
    ? resolveWildfireStatus(
        data?.getPreparedWildfires?.() ?? null,
        archiveStatus(WILDFIRES_SOURCE_ID),
        time.now,
      )
    : null;
  const lightning = isSceneLayerEnabled(scene, "lightning")
    ? resolveLightningStatus(
        data?.getPreparedLightning?.() ?? null,
        archiveStatus(LIGHTNING_SOURCE_ID),
      )
    : null;
  const airQuality = isSceneLayerEnabled(scene, "airQuality")
    ? resolveAirQualityStatus(
        data?.getPreparedAirQuality?.() ?? [],
        {
          cities: archiveStatus(AIR_QUALITY_SOURCE_IDS.cities),
          pins: archiveStatus(AIR_QUALITY_SOURCE_IDS.pins),
        },
        time.now,
      )
    : null;
  const satelliteGroups = shownSatelliteGroups(satellitesPresentationFromScene(scene));
  const satellites = isSceneLayerEnabled(scene, "satellites")
    ? resolveSatelliteStatus(
        satelliteGroups.map((group) => data?.getPreparedSatellites?.(group) ?? null),
        firstNotShown(satelliteGroups.map((group) => archiveStatus(SATELLITE_SOURCE_IDS[group]))),
        time.now,
      )
    : null;
  const tropicalStorms = isSceneLayerEnabled(scene, "tropicalStorms")
    ? resolveTropicalStormStatus(
        data?.getPreparedStorms?.() ?? null,
        data?.getPreparedStormRuns?.() ?? null,
        archiveStatus(TROPICAL_STORMS_SOURCE_ID),
        tropicalStormsPresentationFromScene(scene).forecastDays,
        time.now,
      )
    : null;
  const archive: ArchiveStatuses = {
    iss: archiveStatus(ISS_ORBITAL_TRACK_SOURCE_ID),
    earthquakes: archiveStatus(USGS_EARTHQUAKES_SOURCE_ID),
    earlierEarthquakes: firstNotShown(
      earlierEarthquakeSources(
        earthquakeMaxAgeMs(earthquakePresentationFromScene(scene).maxAge),
      ).map(archiveStatus),
    ),
    clouds: archiveStatus(GLOBAL_CLOUDS_IR_SOURCE_ID),
  };

  return {
    issHint,
    earthquakeHint,
    earthquakeProvenance,
    cloudsHint,
    cloudsProvenance,
    aurora: liveEnough || aurora?.forecastTimeMs != null ? aurora : null,
    precipitation,
    trueColorClouds,
    colorMaps,
    weather,
    volcanoes,
    floods,
    tropicalStorms,
    wildfires,
    lightning,
    airQuality,
    satellites,
    archive,
  };
}

/** The status to tell of several sources that make up one picture. */
function firstNotShown(statuses: readonly (ArchiveStatus | null)[]): ArchiveStatus | null {
  return statuses.find((status) => status !== "shown") ?? statuses[0] ?? null;
}

/** Whether two statuses read the same in the panel. */
export function sameLiveDataStatus(a: LiveDataStatus, b: LiveDataStatus): boolean {
  return (
    a.issHint === b.issHint &&
    a.earthquakeHint === b.earthquakeHint &&
    a.cloudsHint === b.cloudsHint &&
    sameFields(a.aurora, b.aurora, ["hint", "forecastTimeMs"]) &&
    sameFields(a.precipitation, b.precipitation, ["hint", "imageTimeMs", "hoursBehind", "newest"]) &&
    sameFields(a.trueColorClouds, b.trueColorClouds, TRUE_COLOR_CLOUDS_STATUS_FIELDS) &&
    COLOR_MAP_KINDS.every((kind) =>
      sameFields(a.colorMaps[kind], b.colorMaps[kind], ["hint", "dayMs", "daysBehind"]),
    ) &&
    WEATHER_MAP_KINDS.every((kind) =>
      sameFields(a.weather[kind], b.weather[kind], ["hint", "timeMs", "runMs", "hoursBehind"]),
    ) &&
    sameFields(a.volcanoes, b.volcanoes, ["hint", "count"]) &&
    sameFields(a.floods, b.floods, ["hint", "count"]) &&
    sameFields(a.tropicalStorms, b.tropicalStorms, [
      "hint",
      "storms",
      "formingCount",
      "runsFromMs",
    ]) &&
    sameFields(a.wildfires, b.wildfires, ["hint"]) &&
    sameFields(a.airQuality, b.airQuality, AIR_QUALITY_STATUS_FIELDS) &&
    sameFields(a.lightning, b.lightning, LIGHTNING_STATUS_FIELDS) &&
    sameFields(a.satellites, b.satellites, ["hint"]) &&
    sameFields(a.archive, b.archive, [
      "iss",
      "earthquakes",
      "earlierEarthquakes",
      "clouds",
    ]) &&
    sameFields(a.earthquakeProvenance, b.earthquakeProvenance, [
      "origin",
      "snapshotAgeMs",
      "freshnessBand",
      "versionId",
    ]) &&
    sameFields(a.cloudsProvenance, b.cloudsProvenance, [
      "origin",
      "observationAgeMs",
      "freshnessBand",
      "coverageKind",
      "providerKind",
      "versionId",
      "newestObservationTimeMs",
      "oldestObservationTimeMs",
    ])
  );
}

function sameFields<T extends object>(a: T | null, b: T | null, keys: readonly (keyof T)[]): boolean {
  return a === null || b === null ? a === b : keys.every((key) => a[key] === b[key]);
}
