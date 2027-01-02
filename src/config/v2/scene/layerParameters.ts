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
 * Per-layer source parameters: normalization by source, and the row lookups and updates that the
 * presentation accessors share.
 */

import {
  DEFAULT_SOLAR_ANALEMMA_STROKE_RGB,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
} from "../../../core/astronomyOverlayStrokeAppearance";
import { normalizeEarthquakePresentation } from "../../../core/earthquakePresentation";
import { normalizeLunarEclipsePresentation } from "../../../core/eclipse/lunarEclipseAppearance";
import { normalizeSolarEclipsePresentation } from "../../../core/eclipse/solarEclipseAppearance";
import { normalizeIssOrbitalPresentation } from "../../../core/issOrbitalPresentation";
import { normalizeLunarGroundTrackExtentHours } from "../../../core/lunarGroundTrack";
import { normalizeLunarGroundTrackStrokeCss } from "../../../core/lunarGroundTrackAppearance";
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
import { normalizeAirQualityPresentation } from "../../../core/airQualityPresentation";
import { normalizeLightningPresentation } from "../../../core/lightningPresentation";
import { normalizeWildfiresPresentation } from "../../../core/wildfiresPresentation";
import { normalizeFloodsPresentation } from "../../../core/floodsPresentation";
import { normalizeVolcanoesPresentation } from "../../../core/volcanoesPresentation";
import { normalizeShippingLanesPresentation } from "../../../core/shippingLanesPresentation";
import { normalizeFlightRoutesPresentation } from "../../../core/flightRoutesPresentation";
import { normalizeTimeZonesPresentation } from "../../../core/timeZonesPresentation";
import {
  DEFAULT_LUNAR_LOCUS_STROKE_RGB,
  SUPERSEDED_LUNAR_LOCUS_STROKE_RGB,
} from "../../../core/lunarLocus";
import {
  milkyWayPresentationToParameters,
  normalizeMilkyWayPresentation,
} from "../../../core/milkyWayPresentation";
import {
  normalizePlanetaryObjectsPresentation,
  planetaryObjectsPresentationToParameters,
} from "../../../core/planetaryObjectsPresentation";
import { normalizeSublunarMarkerAppearance } from "../../../core/sublunarMarkerAppearance";
import type { LayerSourceConfig, SceneConfig, SceneStackLayerId } from "./sceneTypes";

type Parameters = Record<string, unknown>;

function omitRemovedLunarEclipsePresentationKeys(
  parameters: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!parameters) {
    return {};
  }
  const {
    showForecastVisibilityRegion: _forecastRegion,
    showForecastVisibilityBoundary: _forecastBoundary,
    showVisibilityRegion: _region,
    showVisibilityBoundary: _boundary,
    visibilityBoundaryColor: _boundaryColor,
    visibilityBoundaryThickness: _boundaryThickness,
    visibilityRegionColor: _regionColor,
    visibilityRegionOpacity: _regionOpacity,
    ...rest
  } = parameters;
  return rest;
}

/** Normalizers for `derived` sources, by product. Products without an entry keep their parameters. */
const DERIVED_PARAMETER_NORMALIZERS: ReadonlyMap<string, (p: Parameters) => Parameters> = new Map<
  string,
  (p: Parameters) => Parameters
>([
  [
    "sublunarGroundTrack",
    (p) => ({
      ...p,
      pastHours: normalizeLunarGroundTrackExtentHours(p.pastHours),
      futureHours: normalizeLunarGroundTrackExtentHours(p.futureHours),
      pastColor: normalizeLunarGroundTrackStrokeCss(p.pastColor),
      futureColor: normalizeLunarGroundTrackStrokeCss(p.futureColor),
    }),
  ],
  [
    "planetaryObjects",
    (p) => planetaryObjectsPresentationToParameters(normalizePlanetaryObjectsPresentation(p)),
  ],
  ["milkyWay", (p) => milkyWayPresentationToParameters(normalizeMilkyWayPresentation(p))],
  ["countryBorders", (p) => ({ ...p, ...normalizeCountryBordersPresentation(p) })],
  ["climateBands", (p) => ({ ...p, ...normalizeClimateBandsPresentation(p) })],
  ["dayLength", (p) => ({ ...p, ...normalizeDayLengthPresentation(p) })],
  ["tidalPull", (p) => ({ ...p, ...normalizeTidalPullPresentation(p) })],
  ["locatorGrid", (p) => ({ ...p, ...normalizeLocatorGridPresentation(p) })],
  ["twilightLines", (p) => ({ ...p, ...normalizeTwilightLinesPresentation(p) })],
  ["seasonLines", (p) => ({ ...p, ...normalizeSeasonLinesPresentation(p) })],
  ["tectonicPlates", (p) => ({ ...p, ...normalizeTectonicPlatesPresentation(p) })],
  ["oceanCurrents", (p) => ({ ...p, ...normalizeOceanCurrentsPresentation(p) })],
  ["cityLabels", (p) => ({ ...p, ...normalizeCityLabelsPresentation(p) })],
  ["routes", (p) => ({ ...p, ...normalizeRoutesPresentation(p) })],
  ["opposites", (p) => ({ ...p, ...normalizeOppositesPresentation(p) })],
  ["shippingLanes", (p) => ({ ...p, ...normalizeShippingLanesPresentation(p) })],
  ["tropicalStorms", (p) => ({ ...p, ...normalizeTropicalStormsPresentation(p) })],
  ["satellites", (p) => ({ ...p, ...normalizeSatellitesPresentation(p) })],
  ["airPressure", (p) => ({ ...p, ...normalizeAirPressurePresentation(p) })],
  ["wind", (p) => ({ ...p, ...normalizeFlowPresentation(p) })],
  ["jetStream", (p) => ({ ...p, ...normalizeFlowPresentation(p) })],
  ["waves", (p) => ({ ...p, ...normalizeFlowPresentation(p) })],
  ["seaCurrents", (p) => ({ ...p, ...normalizeFlowPresentation(p) })],
  ["airQuality", (p) => ({ ...p, ...normalizeAirQualityPresentation(p) })],
  ["lightning", (p) => ({ ...p, ...normalizeLightningPresentation(p) })],
  ["wildfires", (p) => ({ ...p, ...normalizeWildfiresPresentation(p) })],
  ["flightRoutes", (p) => ({ ...p, ...normalizeFlightRoutesPresentation(p) })],
  ["timeZones", (p) => ({ ...p, ...normalizeTimeZonesPresentation(p) })],
  ["civilDates", (p) => ({ ...p, ...normalizeCivilDatesPresentation(p) })],
  ["solarMeridians", (p) => ({ ...p, ...normalizeSolarMeridiansPresentation(p) })],
  ["lunarHorizon", (p) => ({ ...p, ...normalizeLunarHorizonPresentation(p) })],
  ["sublunarPoint", (p) => ({ ...p, ...normalizeSublunarMarkerAppearance(p) })],
  [
    "sublunarLocus",
    (p) => {
      const presentation = normalizeLunarLocusPresentation(p);
      return {
        ...p,
        ...presentation,
        strokeColor:
          presentation.strokeColor === SUPERSEDED_LUNAR_LOCUS_STROKE_RGB
            ? DEFAULT_LUNAR_LOCUS_STROKE_RGB
            : presentation.strokeColor,
      };
    },
  ],
  [
    "solarAnalemmaGroundTrack",
    (p) => ({ ...p, ...normalizePathStroke(p, DEFAULT_SOLAR_ANALEMMA_STROKE_RGB) }),
  ],
  ["solarEclipseLiveFootprint", (p) => ({ ...p, ...normalizeSolarEclipsePresentation(p) })],
  [
    "lunarEclipseVisibility",
    (p) => ({
      ...omitRemovedLunarEclipsePresentationKeys(p),
      ...normalizeLunarEclipsePresentation(p),
    }),
  ],
]);

export type AstronomyPathStroke = {
  strokeColor: string;
  strokeThickness: ReturnType<typeof normalizeAstronomyPathThicknessId>;
};

export function normalizePathStroke(
  parameters: Parameters | undefined,
  defaultColor: string,
): AstronomyPathStroke {
  return {
    strokeColor: normalizeAstronomyPathColorCss(parameters?.strokeColor, defaultColor),
    strokeThickness: normalizeAstronomyPathThicknessId(parameters?.strokeThickness),
  };
}

export type LunarLocusPresentation = AstronomyPathStroke & {
  /** Marks where the Moon next crosses the Earth's orbital plane. */
  nodesVisible: boolean;
};

export function normalizeLunarLocusPresentation(
  parameters: Parameters | undefined,
): LunarLocusPresentation {
  return {
    ...normalizePathStroke(parameters, DEFAULT_LUNAR_LOCUS_STROKE_RGB),
    nodesVisible: typeof parameters?.nodesVisible === "boolean" ? parameters.nodesVisible : true,
  };
}

const POINT_PARAMETER_NORMALIZERS: ReadonlyMap<string, (raw: unknown) => object> = new Map<
  string,
  (raw: unknown) => object
>([
  ["usgs-earthquakes-v1", normalizeEarthquakePresentation],
  ["nasa-eonet-volcanoes-v1", normalizeVolcanoesPresentation],
  ["gdacs-floods-v1", normalizeFloodsPresentation],
]);

/** Brings a source's presentation parameters into range; other sources pass through unchanged. */
export function normalizeLayerSourceParameters(source: LayerSourceConfig): LayerSourceConfig {
  switch (source.kind) {
    case "derived": {
      const normalize = DERIVED_PARAMETER_NORMALIZERS.get(source.product);
      return normalize ? { ...source, parameters: normalize(source.parameters ?? {}) } : source;
    }
    case "dynamicPointFeatures": {
      const normalize = POINT_PARAMETER_NORMALIZERS.get(source.sourceId);
      return normalize
        ? { ...source, parameters: { ...source.parameters, ...normalize(source.parameters) } }
        : source;
    }
    case "dynamicTracks": {
      const { pastMinutes: _past, futureMinutes: _future, ...kept } = source.parameters ?? {};
      return {
        ...source,
        parameters: { ...kept, ...normalizeIssOrbitalPresentation(source.parameters) },
      };
    }
    default:
      return source;
  }
}

/** The source kinds that carry presentation parameters. */
type ParameterizedSourceKind = "derived" | "dynamicPointFeatures" | "dynamicTracks";

export function layerParameters(
  scene: SceneConfig,
  id: SceneStackLayerId,
  kind: ParameterizedSourceKind,
): Parameters | undefined {
  const source = scene.layers.find((row) => row.id === id)?.source;
  return source?.kind === kind && "parameters" in source ? source.parameters : undefined;
}

/** Merges parameters into one layer's source and normalizes the result. */
export function mergeLayerParameters(
  scene: SceneConfig,
  id: SceneStackLayerId,
  kind: ParameterizedSourceKind,
  patch: Parameters,
): SceneConfig {
  return {
    ...scene,
    layers: scene.layers.map((row) => {
      if (row.id !== id || row.source.kind !== kind) {
        return row;
      }
      const current = "parameters" in row.source ? row.source.parameters : undefined;
      const source = { ...row.source, parameters: { ...current, ...patch } } as LayerSourceConfig;
      return { ...row, source: normalizeLayerSourceParameters(source) };
    }),
  };
}
