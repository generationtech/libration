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
 * Reads and edits what the Config panel exposes for each layer. Every edit returns a new scene.
 */

import type { ColorMapKind } from "../../../core/colorMaps";
import { DEFAULT_SOLAR_ANALEMMA_STROKE_RGB } from "../../../core/astronomyOverlayStrokeAppearance";
import {
  type EarthquakePresentation,
  normalizeEarthquakePresentation,
} from "../../../core/earthquakePresentation";
import {
  type EclipseAlignmentPresentation,
  normalizeEclipseAlignmentPresentation,
} from "../../../core/eclipse/eclipseAlignmentAppearance";
import {
  type EclipseInfoPresentation,
  normalizeEclipseInfoPresentation,
} from "../../../core/eclipse/eclipseInfoAppearance";
import { normalizeLunarEclipsePresentation } from "../../../core/eclipse/lunarEclipseAppearance";
import {
  type ReferenceCityEclipsePresentation,
  normalizeReferenceCityEclipsePresentation,
} from "../../../core/eclipse/referenceCityEclipseAppearance";
import { normalizeSolarEclipsePresentation } from "../../../core/eclipse/solarEclipseAppearance";
import {
  type IssOrbitalPresentation,
  normalizeIssOrbitalPresentation,
} from "../../../core/issOrbitalPresentation";
import { normalizeLunarGroundTrackExtentHours } from "../../../core/lunarGroundTrack";
import { normalizeLunarGroundTrackStrokeCss } from "../../../core/lunarGroundTrackAppearance";
import {
  type CivilDatesPresentation,
  normalizeCivilDatesPresentation,
} from "../../../core/civilDatesPresentation";
import {
  type SolarMeridiansPresentation,
  normalizeSolarMeridiansPresentation,
} from "../../../core/solarMeridiansPresentation";
import {
  type CountryBordersPresentation,
  normalizeCountryBordersPresentation,
} from "../../../core/countryBordersPresentation";
import {
  type ClimateBandsPresentation,
  normalizeClimateBandsPresentation,
} from "../../../core/climateBandsPresentation";
import {
  type DayLengthPresentation,
  normalizeDayLengthPresentation,
} from "../../../core/dayLengthPresentation";
import {
  type TidalPullPresentation,
  normalizeTidalPullPresentation,
} from "../../../core/tidalPullPresentation";
import {
  type LocatorGridPresentation,
  normalizeLocatorGridPresentation,
} from "../../../core/locatorGridPresentation";
import {
  type TwilightLinesPresentation,
  normalizeTwilightLinesPresentation,
} from "../../../core/twilightLinesPresentation";
import {
  type SeasonLinesPresentation,
  normalizeSeasonLinesPresentation,
} from "../../../core/seasonLinesPresentation";
import {
  type TectonicPlatesPresentation,
  normalizeTectonicPlatesPresentation,
} from "../../../core/tectonicPlatesPresentation";
import {
  type OceanCurrentsPresentation,
  normalizeOceanCurrentsPresentation,
} from "../../../core/oceanCurrentsPresentation";
import {
  type CityLabelsPresentation,
  normalizeCityLabelsPresentation,
} from "../../../core/cityLabelsPresentation";
import {
  type RoutesPresentation,
  normalizeRoutesPresentation,
} from "../../../core/routesPresentation";
import {
  type OppositesPresentation,
  normalizeOppositesPresentation,
} from "../../../core/oppositesPresentation";
import {
  normalizeTropicalStormsPresentation,
  type TropicalStormsPresentation,
} from "../../../core/tropicalStormsPresentation";
import {
  type VolcanoesPresentation,
  normalizeVolcanoesPresentation,
} from "../../../core/volcanoesPresentation";
import { type FloodsPresentation, normalizeFloodsPresentation } from "../../../core/floodsPresentation";
import {
  normalizeSatellitesPresentation,
  type SatellitesPresentation,
} from "../../../core/satellitesPresentation";
import {
  type AirPressurePresentation,
  normalizeAirPressurePresentation,
} from "../../../core/airPressurePresentation";
import { type FlowPresentation, normalizeFlowPresentation } from "../../../core/flowPresentation";
import type { FlowKind } from "../../../core/flow";
import {
  normalizeAirQualityPresentation,
  type AirQualityPresentation,
} from "../../../core/airQualityPresentation";
import {
  normalizeLightningPresentation,
  type LightningPresentation,
} from "../../../core/lightningPresentation";
import {
  normalizeWildfiresPresentation,
  type WildfiresPresentation,
} from "../../../core/wildfiresPresentation";
import {
  type ShippingLanesPresentation,
  normalizeShippingLanesPresentation,
} from "../../../core/shippingLanesPresentation";
import {
  type FlightRoutesPresentation,
  normalizeFlightRoutesPresentation,
} from "../../../core/flightRoutesPresentation";
import {
  type TimeZonesPresentation,
  normalizeTimeZonesPresentation,
} from "../../../core/timeZonesPresentation";
import {
  type LunarHorizonPresentation,
  normalizeLunarHorizonPresentation,
} from "../../../core/lunarHorizonPresentation";
import {
  type MilkyWayPresentation,
  type MilkyWayPresentationPatch,
  mergeMilkyWayPresentation,
  milkyWayPresentationToParameters,
  normalizeMilkyWayPresentation,
} from "../../../core/milkyWayPresentation";
import {
  type PlanetaryObjectsPresentation,
  type PlanetaryObjectsPresentationPatch,
  mergePlanetaryObjectsPresentation,
  normalizePlanetaryObjectsPresentation,
  planetaryObjectsPresentationToParameters,
} from "../../../core/planetaryObjectsPresentation";
import {
  type SublunarMarkerAppearance,
  normalizeSublunarMarkerAppearance,
} from "../../../core/sublunarMarkerAppearance";
import {
  canonicalEquirectBaseMapIdForPersistence,
  factoryBaseMapPresentationForMapId,
} from "../../baseMapAssetResolve";
import {
  getBaseMapPresentationForMapId,
  setBaseMapPresentationForMapId,
  type BaseMapPresentationConfig,
} from "../../baseMapPresentation";
import {
  DEFAULT_AURORA_LAYER_OPACITY,
  DEFAULT_CLOUDS_LAYER_OPACITY,
  DEFAULT_PRECIPITATION_LAYER_OPACITY,
  DEFAULT_TRUE_COLOR_CLOUDS_LAYER_OPACITY,
  DEFAULT_AIR_TEMPERATURE_LAYER_OPACITY,
  DEFAULT_WIND_LAYER_OPACITY,
  DEFAULT_LAND_RISK_LAYER_OPACITY,
  DEFAULT_SEA_LAYER_OPACITY,
} from "./factoryScene";
import {
  type AstronomyPathStroke,
  layerParameters,
  mergeLayerParameters,
  type LunarLocusPresentation,
  normalizeLunarLocusPresentation,
  normalizePathStroke,
} from "./layerParameters";
import type { SceneConfig } from "./sceneTypes";

/** Switches the base map. A map the user has not tuned starts with its own factory look. */
export function applyBaseMapSelectionToScene(scene: SceneConfig, mapId: string): SceneConfig {
  const id = canonicalEquirectBaseMapIdForPersistence(mapId);
  const { baseMap } = scene;
  const presentation = getBaseMapPresentationForMapId(
    id,
    baseMap.presentationByMapId,
    factoryBaseMapPresentationForMapId(id),
  );
  return applyBaseMapPresentationToScene({ ...scene, baseMap: { ...baseMap, id } }, presentation);
}

/** Tunes the look of the selected base map. */
export function applyBaseMapPresentationToScene(
  scene: SceneConfig,
  presentation: BaseMapPresentationConfig,
): SceneConfig {
  const { baseMap } = scene;
  const presentationByMapId = setBaseMapPresentationForMapId(
    baseMap.presentationByMapId,
    baseMap.id,
    presentation,
  );
  return {
    ...scene,
    baseMap: {
      ...baseMap,
      presentationByMapId,
      presentation: getBaseMapPresentationForMapId(
        baseMap.id,
        presentationByMapId,
        baseMap.presentation,
      ),
    },
  };
}

export function lunarGroundTrackExtentsFromScene(scene: SceneConfig): {
  pastHours: number;
  futureHours: number;
} {
  const params = layerParameters(scene, "lunarGroundTrack", "derived");
  return {
    pastHours: normalizeLunarGroundTrackExtentHours(params?.pastHours),
    futureHours: normalizeLunarGroundTrackExtentHours(params?.futureHours),
  };
}

export function lunarGroundTrackColorsFromScene(scene: SceneConfig): {
  pastColor: string;
  futureColor: string;
} {
  const params = layerParameters(scene, "lunarGroundTrack", "derived");
  return {
    pastColor: normalizeLunarGroundTrackStrokeCss(params?.pastColor),
    futureColor: normalizeLunarGroundTrackStrokeCss(params?.futureColor),
  };
}

export function applyLunarGroundTrackExtentToScene(
  scene: SceneConfig,
  which: "pastHours" | "futureHours",
  hours: unknown,
): SceneConfig {
  return mergeLayerParameters(scene, "lunarGroundTrack", "derived", { [which]: hours });
}

export function applyLunarGroundTrackColorToScene(
  scene: SceneConfig,
  which: "pastColor" | "futureColor",
  color: unknown,
): SceneConfig {
  return mergeLayerParameters(scene, "lunarGroundTrack", "derived", { [which]: color });
}

export function earthquakePresentationFromScene(scene: SceneConfig): EarthquakePresentation {
  return normalizeEarthquakePresentation(layerParameters(scene, "earthquakes", "dynamicPointFeatures"));
}

export function applyEarthquakePresentationToScene(
  scene: SceneConfig,
  patch: Partial<EarthquakePresentation>,
): SceneConfig {
  const next = normalizeEarthquakePresentation({ ...earthquakePresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "earthquakes", "dynamicPointFeatures", next);
}

export const LAYER_OPACITY_DEFAULTS: Readonly<Record<AdjustableOpacityLayerId, number>> = {
  globalCloudsIr: DEFAULT_CLOUDS_LAYER_OPACITY,
  trueColorClouds: DEFAULT_TRUE_COLOR_CLOUDS_LAYER_OPACITY,
  precipitation: DEFAULT_PRECIPITATION_LAYER_OPACITY,
  lightning: 1,
  aurora: DEFAULT_AURORA_LAYER_OPACITY,
  seaTemperature: DEFAULT_SEA_LAYER_OPACITY,
  seaTemperatureAnomaly: DEFAULT_SEA_LAYER_OPACITY,
  seaIce: DEFAULT_SEA_LAYER_OPACITY,
  fireDanger: DEFAULT_LAND_RISK_LAYER_OPACITY,
  drought: DEFAULT_LAND_RISK_LAYER_OPACITY,
  airTemperature: DEFAULT_AIR_TEMPERATURE_LAYER_OPACITY,
  wind: DEFAULT_WIND_LAYER_OPACITY,
  jetStream: DEFAULT_WIND_LAYER_OPACITY,
  waves: DEFAULT_SEA_LAYER_OPACITY,
  seaCurrents: DEFAULT_WIND_LAYER_OPACITY,
};

/** Layers whose opacity is a setting of its own. */
export type AdjustableOpacityLayerId =
  | "globalCloudsIr"
  | "trueColorClouds"
  | "precipitation"
  | "lightning"
  | "aurora"
  | "airTemperature"
  | FlowKind
  | ColorMapKind;

export function layerOpacityFromScene(scene: SceneConfig, id: AdjustableOpacityLayerId): number {
  return clampLayerOpacity(id, scene.layers.find((row) => row.id === id)?.opacity);
}

export function applyLayerOpacityToScene(
  scene: SceneConfig,
  id: AdjustableOpacityLayerId,
  opacity: number,
): SceneConfig {
  const next = clampLayerOpacity(id, opacity);
  return {
    ...scene,
    layers: scene.layers.map((row) => (row.id === id ? { ...row, opacity: next } : row)),
  };
}

function clampLayerOpacity(id: AdjustableOpacityLayerId, opacity: number | undefined): number {
  return typeof opacity === "number" && Number.isFinite(opacity)
    ? Math.min(1, Math.max(0, opacity))
    : LAYER_OPACITY_DEFAULTS[id];
}

export function issOrbitalPresentationFromScene(scene: SceneConfig): IssOrbitalPresentation {
  return normalizeIssOrbitalPresentation(layerParameters(scene, "orbitalTracks", "dynamicTracks"));
}

export function applyIssOrbitalPresentationToScene(
  scene: SceneConfig,
  patch: Partial<IssOrbitalPresentation>,
): SceneConfig {
  const current = issOrbitalPresentationFromScene(scene);
  const nextRaw: Record<string, unknown> = { ...current, ...patch };
  // Orbit base color is the label family. When past color is still linked to
  // the previous base (factory default), it follows so the control is not dead.
  if (
    patch.baseColor !== undefined &&
    patch.pastColor === undefined &&
    current.pastColor === current.baseColor
  ) {
    delete nextRaw.pastColor;
  }
  return mergeLayerParameters(
    scene,
    "orbitalTracks",
    "dynamicTracks",
    normalizeIssOrbitalPresentation(nextRaw),
  );
}

export function planetaryObjectsPresentationFromScene(scene: SceneConfig): PlanetaryObjectsPresentation {
  return normalizePlanetaryObjectsPresentation(layerParameters(scene, "planetaryObjects", "derived"));
}

export function applyPlanetaryObjectsPresentationToScene(
  scene: SceneConfig,
  patch: PlanetaryObjectsPresentationPatch,
): SceneConfig {
  const next = mergePlanetaryObjectsPresentation(planetaryObjectsPresentationFromScene(scene), patch);
  return mergeLayerParameters(scene, "planetaryObjects", "derived", planetaryObjectsPresentationToParameters(next));
}

export function milkyWayPresentationFromScene(scene: SceneConfig): MilkyWayPresentation {
  return normalizeMilkyWayPresentation(layerParameters(scene, "milkyWay", "derived"));
}

export function applyMilkyWayPresentationToScene(
  scene: SceneConfig,
  patch: MilkyWayPresentationPatch,
): SceneConfig {
  const next = mergeMilkyWayPresentation(milkyWayPresentationFromScene(scene), patch);
  return mergeLayerParameters(scene, "milkyWay", "derived", milkyWayPresentationToParameters(next));
}

export function sublunarMarkerAppearanceFromScene(scene: SceneConfig): SublunarMarkerAppearance {
  return normalizeSublunarMarkerAppearance(layerParameters(scene, "sublunarMarker", "derived"));
}

export function applySublunarMarkerAppearanceToScene(
  scene: SceneConfig,
  patch: Partial<SublunarMarkerAppearance>,
): SceneConfig {
  const next = normalizeSublunarMarkerAppearance({ ...sublunarMarkerAppearanceFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "sublunarMarker", "derived", next);
}

type SolarEclipsePresentation = ReturnType<typeof normalizeSolarEclipsePresentation>;
type LunarEclipsePresentation = ReturnType<typeof normalizeLunarEclipsePresentation>;

/** Callers may pass any forecast horizon; normalization snaps it to a supported one. */
type EclipsePresentationPatch<T> = Partial<Omit<T, "forecastHorizonDays">> & {
  forecastHorizonDays?: number;
};

export function solarEclipsePresentationFromScene(scene: SceneConfig): SolarEclipsePresentation {
  return normalizeSolarEclipsePresentation(layerParameters(scene, "solarEclipse", "derived"));
}

export function applySolarEclipsePresentationToScene(
  scene: SceneConfig,
  patch: EclipsePresentationPatch<SolarEclipsePresentation>,
): SceneConfig {
  const next = normalizeSolarEclipsePresentation({ ...solarEclipsePresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "solarEclipse", "derived", next);
}

export function lunarEclipsePresentationFromScene(scene: SceneConfig): LunarEclipsePresentation {
  return normalizeLunarEclipsePresentation(layerParameters(scene, "lunarEclipse", "derived"));
}

export function applyLunarEclipsePresentationToScene(
  scene: SceneConfig,
  patch: EclipsePresentationPatch<LunarEclipsePresentation>,
): SceneConfig {
  const next = normalizeLunarEclipsePresentation({ ...lunarEclipsePresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "lunarEclipse", "derived", next);
}

export function referenceCityEclipsePresentationFromScene(
  scene: SceneConfig,
): ReferenceCityEclipsePresentation {
  return normalizeReferenceCityEclipsePresentation(scene.eclipseCircumstances);
}

export function applyReferenceCityEclipsePresentationToScene(
  scene: SceneConfig,
  patch: Partial<ReferenceCityEclipsePresentation>,
): SceneConfig {
  const current = referenceCityEclipsePresentationFromScene(scene);
  return {
    ...scene,
    eclipseCircumstances: normalizeReferenceCityEclipsePresentation({ ...current, ...patch }),
  };
}

export function eclipseAlignmentPresentationFromScene(
  scene: SceneConfig,
): EclipseAlignmentPresentation {
  return normalizeEclipseAlignmentPresentation(scene.eclipseAlignment);
}

export function applyEclipseAlignmentPresentationToScene(
  scene: SceneConfig,
  patch: Partial<EclipseAlignmentPresentation>,
): SceneConfig {
  const current = eclipseAlignmentPresentationFromScene(scene);
  return {
    ...scene,
    eclipseAlignment: normalizeEclipseAlignmentPresentation({ ...current, ...patch }),
  };
}

export function eclipseInfoPresentationFromScene(scene: SceneConfig): EclipseInfoPresentation {
  return normalizeEclipseInfoPresentation(scene.eclipseInfo);
}

export function applyEclipseInfoPresentationToScene(
  scene: SceneConfig,
  patch: Partial<EclipseInfoPresentation>,
): SceneConfig {
  const current = eclipseInfoPresentationFromScene(scene);
  return {
    ...scene,
    eclipseInfo: normalizeEclipseInfoPresentation({ ...current, ...patch }),
  };
}

export function timeZonesPresentationFromScene(scene: SceneConfig): TimeZonesPresentation {
  return normalizeTimeZonesPresentation(layerParameters(scene, "timeZones", "derived"));
}

export function applyTimeZonesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof TimeZonesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeTimeZonesPresentation({ ...timeZonesPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "timeZones", "derived", { ...next });
}

export function civilDatesPresentationFromScene(scene: SceneConfig): CivilDatesPresentation {
  return normalizeCivilDatesPresentation(layerParameters(scene, "civilDates", "derived"));
}

export function applyCivilDatesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof CivilDatesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeCivilDatesPresentation({
    ...civilDatesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "civilDates", "derived", { ...next });
}

export function solarMeridiansPresentationFromScene(scene: SceneConfig): SolarMeridiansPresentation {
  return normalizeSolarMeridiansPresentation(layerParameters(scene, "solarMeridians", "derived"));
}

export function applySolarMeridiansPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof SolarMeridiansPresentation]?: unknown },
): SceneConfig {
  const next = normalizeSolarMeridiansPresentation({
    ...solarMeridiansPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "solarMeridians", "derived", { ...next });
}

export function countryBordersPresentationFromScene(scene: SceneConfig): CountryBordersPresentation {
  return normalizeCountryBordersPresentation(layerParameters(scene, "countryBorders", "derived"));
}

export function applyCountryBordersPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof CountryBordersPresentation]?: unknown },
): SceneConfig {
  const next = normalizeCountryBordersPresentation({
    ...countryBordersPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "countryBorders", "derived", { ...next });
}

export function climateBandsPresentationFromScene(scene: SceneConfig): ClimateBandsPresentation {
  return normalizeClimateBandsPresentation(layerParameters(scene, "climateBands", "derived"));
}

export function applyClimateBandsPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof ClimateBandsPresentation]?: unknown },
): SceneConfig {
  const next = normalizeClimateBandsPresentation({
    ...climateBandsPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "climateBands", "derived", { ...next });
}

export function dayLengthPresentationFromScene(scene: SceneConfig): DayLengthPresentation {
  return normalizeDayLengthPresentation(layerParameters(scene, "dayLength", "derived"));
}

export function applyDayLengthPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof DayLengthPresentation]?: unknown },
): SceneConfig {
  const next = normalizeDayLengthPresentation({
    ...dayLengthPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "dayLength", "derived", { ...next });
}

export function tidalPullPresentationFromScene(scene: SceneConfig): TidalPullPresentation {
  return normalizeTidalPullPresentation(layerParameters(scene, "tidalPull", "derived"));
}

export function applyTidalPullPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof TidalPullPresentation]?: unknown },
): SceneConfig {
  const next = normalizeTidalPullPresentation({
    ...tidalPullPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "tidalPull", "derived", { ...next });
}

export function locatorGridPresentationFromScene(scene: SceneConfig): LocatorGridPresentation {
  return normalizeLocatorGridPresentation(layerParameters(scene, "locatorGrid", "derived"));
}

export function applyLocatorGridPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof LocatorGridPresentation]?: unknown },
): SceneConfig {
  const next = normalizeLocatorGridPresentation({
    ...locatorGridPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "locatorGrid", "derived", { ...next });
}

export function twilightLinesPresentationFromScene(scene: SceneConfig): TwilightLinesPresentation {
  return normalizeTwilightLinesPresentation(layerParameters(scene, "twilightLines", "derived"));
}

export function applyTwilightLinesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof TwilightLinesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeTwilightLinesPresentation({
    ...twilightLinesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "twilightLines", "derived", { ...next });
}

export function seasonLinesPresentationFromScene(scene: SceneConfig): SeasonLinesPresentation {
  return normalizeSeasonLinesPresentation(layerParameters(scene, "seasonLines", "derived"));
}

export function applySeasonLinesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof SeasonLinesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeSeasonLinesPresentation({
    ...seasonLinesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "seasonLines", "derived", { ...next });
}

export function tectonicPlatesPresentationFromScene(scene: SceneConfig): TectonicPlatesPresentation {
  return normalizeTectonicPlatesPresentation(layerParameters(scene, "tectonicPlates", "derived"));
}

export function applyTectonicPlatesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof TectonicPlatesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeTectonicPlatesPresentation({
    ...tectonicPlatesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "tectonicPlates", "derived", { ...next });
}

export function oceanCurrentsPresentationFromScene(scene: SceneConfig): OceanCurrentsPresentation {
  return normalizeOceanCurrentsPresentation(layerParameters(scene, "oceanCurrents", "derived"));
}

export function applyOceanCurrentsPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof OceanCurrentsPresentation]?: unknown },
): SceneConfig {
  const next = normalizeOceanCurrentsPresentation({
    ...oceanCurrentsPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "oceanCurrents", "derived", { ...next });
}

export function cityLabelsPresentationFromScene(scene: SceneConfig): CityLabelsPresentation {
  return normalizeCityLabelsPresentation(layerParameters(scene, "cityLabels", "derived"));
}

export function applyCityLabelsPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof CityLabelsPresentation]?: unknown },
): SceneConfig {
  const next = normalizeCityLabelsPresentation({
    ...cityLabelsPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "cityLabels", "derived", { ...next });
}

export function routesPresentationFromScene(scene: SceneConfig): RoutesPresentation {
  return normalizeRoutesPresentation(layerParameters(scene, "routes", "derived"));
}

export function applyRoutesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof RoutesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeRoutesPresentation({
    ...routesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "routes", "derived", { ...next });
}

export function volcanoesPresentationFromScene(scene: SceneConfig): VolcanoesPresentation {
  return normalizeVolcanoesPresentation(layerParameters(scene, "volcanoes", "dynamicPointFeatures"));
}

export function applyVolcanoesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof VolcanoesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeVolcanoesPresentation({
    ...volcanoesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "volcanoes", "dynamicPointFeatures", { ...next });
}

export function floodsPresentationFromScene(scene: SceneConfig): FloodsPresentation {
  return normalizeFloodsPresentation(layerParameters(scene, "floods", "dynamicPointFeatures"));
}

export function applyFloodsPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof FloodsPresentation]?: unknown },
): SceneConfig {
  const next = normalizeFloodsPresentation({ ...floodsPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "floods", "dynamicPointFeatures", { ...next });
}

export function satellitesPresentationFromScene(scene: SceneConfig): SatellitesPresentation {
  return normalizeSatellitesPresentation(layerParameters(scene, "satellites", "derived"));
}

export function applySatellitesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof SatellitesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeSatellitesPresentation({
    ...satellitesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "satellites", "derived", { ...next });
}

export function airPressurePresentationFromScene(scene: SceneConfig): AirPressurePresentation {
  return normalizeAirPressurePresentation(layerParameters(scene, "airPressure", "derived"));
}

export function applyAirPressurePresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof AirPressurePresentation]?: unknown },
): SceneConfig {
  const next = normalizeAirPressurePresentation({
    ...airPressurePresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "airPressure", "derived", { ...next });
}

export function flowPresentationFromScene(scene: SceneConfig, kind: FlowKind): FlowPresentation {
  return normalizeFlowPresentation(layerParameters(scene, kind, "derived"));
}

export function applyFlowPresentationToScene(
  scene: SceneConfig,
  kind: FlowKind,
  patch: { [K in keyof FlowPresentation]?: unknown },
): SceneConfig {
  const next = normalizeFlowPresentation({ ...flowPresentationFromScene(scene, kind), ...patch });
  return mergeLayerParameters(scene, kind, "derived", { ...next });
}

export function airQualityPresentationFromScene(scene: SceneConfig): AirQualityPresentation {
  return normalizeAirQualityPresentation(layerParameters(scene, "airQuality", "derived"));
}

export function applyAirQualityPresentationToScene(
  scene: SceneConfig,
  patch: Partial<AirQualityPresentation>,
): SceneConfig {
  const next = normalizeAirQualityPresentation({ ...airQualityPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "airQuality", "derived", { ...next });
}

export function lightningPresentationFromScene(scene: SceneConfig): LightningPresentation {
  return normalizeLightningPresentation(layerParameters(scene, "lightning", "derived"));
}

export function applyLightningPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof LightningPresentation]?: unknown },
): SceneConfig {
  const next = normalizeLightningPresentation({ ...lightningPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "lightning", "derived", { ...next });
}

export function wildfiresPresentationFromScene(scene: SceneConfig): WildfiresPresentation {
  return normalizeWildfiresPresentation(layerParameters(scene, "wildfires", "derived"));
}

export function applyWildfiresPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof WildfiresPresentation]?: unknown },
): SceneConfig {
  const next = normalizeWildfiresPresentation({ ...wildfiresPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "wildfires", "derived", { ...next });
}

export function tropicalStormsPresentationFromScene(
  scene: SceneConfig,
): TropicalStormsPresentation {
  return normalizeTropicalStormsPresentation(layerParameters(scene, "tropicalStorms", "derived"));
}

export function applyTropicalStormsPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof TropicalStormsPresentation]?: unknown },
): SceneConfig {
  const next = normalizeTropicalStormsPresentation({
    ...tropicalStormsPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "tropicalStorms", "derived", { ...next });
}

export function oppositesPresentationFromScene(scene: SceneConfig): OppositesPresentation {
  return normalizeOppositesPresentation(layerParameters(scene, "opposites", "derived"));
}

export function applyOppositesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof OppositesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeOppositesPresentation({
    ...oppositesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "opposites", "derived", { ...next });
}

export function shippingLanesPresentationFromScene(scene: SceneConfig): ShippingLanesPresentation {
  return normalizeShippingLanesPresentation(layerParameters(scene, "shippingLanes", "derived"));
}

export function applyShippingLanesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof ShippingLanesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeShippingLanesPresentation({
    ...shippingLanesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "shippingLanes", "derived", { ...next });
}

export function flightRoutesPresentationFromScene(scene: SceneConfig): FlightRoutesPresentation {
  return normalizeFlightRoutesPresentation(layerParameters(scene, "flightRoutes", "derived"));
}

export function applyFlightRoutesPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof FlightRoutesPresentation]?: unknown },
): SceneConfig {
  const next = normalizeFlightRoutesPresentation({
    ...flightRoutesPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "flightRoutes", "derived", { ...next });
}

export function lunarHorizonPresentationFromScene(scene: SceneConfig): LunarHorizonPresentation {
  return normalizeLunarHorizonPresentation(layerParameters(scene, "lunarHorizon", "derived"));
}

export function applyLunarHorizonPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof LunarHorizonPresentation]?: unknown },
): SceneConfig {
  const next = normalizeLunarHorizonPresentation({
    ...lunarHorizonPresentationFromScene(scene),
    ...patch,
  });
  return mergeLayerParameters(scene, "lunarHorizon", "derived", { ...next });
}

export function lunarLocusPresentationFromScene(scene: SceneConfig): LunarLocusPresentation {
  return normalizeLunarLocusPresentation(layerParameters(scene, "lunarLocus", "derived"));
}

export function applyLunarLocusPresentationToScene(
  scene: SceneConfig,
  patch: { [K in keyof LunarLocusPresentation]?: unknown },
): SceneConfig {
  const next = normalizeLunarLocusPresentation({ ...lunarLocusPresentationFromScene(scene), ...patch });
  return mergeLayerParameters(scene, "lunarLocus", "derived", { ...next });
}

export function solarAnalemmaStrokeFromScene(scene: SceneConfig): AstronomyPathStroke {
  return normalizePathStroke(layerParameters(scene, "solarAnalemma", "derived"), DEFAULT_SOLAR_ANALEMMA_STROKE_RGB);
}

export function applySolarAnalemmaStrokeToScene(
  scene: SceneConfig,
  patch: { strokeColor?: unknown; strokeThickness?: unknown },
): SceneConfig {
  const current = solarAnalemmaStrokeFromScene(scene);
  return mergeLayerParameters(scene, "solarAnalemma", "derived", {
    strokeColor: patch.strokeColor !== undefined ? patch.strokeColor : current.strokeColor,
    strokeThickness: patch.strokeThickness !== undefined ? patch.strokeThickness : current.strokeThickness,
  });
}
