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

import {
  type AppConfig,
  type SceneConfig,
  resolveCitiesForPins,
  resolveEnabledCustomPinsForMap,
} from "../config/appConfig";
import type { SceneContentId } from "../config/v2/scene/sceneTypes";
import { getBaseMapPresentationForMapId } from "../config/baseMapPresentation";
import { resolvePinRoutes } from "../config/pinRoutes";
import { planSceneStackComposition } from "../config/sceneStackComposition";
import { displayTimeModeFromTopBandTimeMode } from "../core/displayTimeMode";
import {
  resolvePinCityNameTextFontAssetId,
  resolvePinDateTimeTextFontAssetId,
} from "../config/productTextFont";
import type { SceneLayerInstance } from "../config/v2/sceneConfig";
import {
  earthquakePresentationFromScene,
  eclipseAlignmentPresentationFromScene,
  eclipseInfoPresentationFromScene,
  issOrbitalPresentationFromScene,
  lunarEclipsePresentationFromScene,
  planetaryObjectsPresentationFromScene,
  lunarHorizonPresentationFromScene,
  countryBordersPresentationFromScene,
  climateBandsPresentationFromScene,
  dayLengthPresentationFromScene,
  tidalPullPresentationFromScene,
  locatorGridPresentationFromScene,
  twilightLinesPresentationFromScene,
  seasonLinesPresentationFromScene,
  tectonicPlatesPresentationFromScene,
  oceanCurrentsPresentationFromScene,
  cityLabelsPresentationFromScene,
  routesPresentationFromScene,
  oppositesPresentationFromScene,
  tropicalStormsPresentationFromScene,
  satellitesPresentationFromScene,
  airPressurePresentationFromScene,
  flowPresentationFromScene,
  airQualityPresentationFromScene,
  lightningPresentationFromScene,
  wildfiresPresentationFromScene,
  volcanoesPresentationFromScene,
  floodsPresentationFromScene,
  shippingLanesPresentationFromScene,
  flightRoutesPresentationFromScene,
  timeZonesPresentationFromScene,
  civilDatesPresentationFromScene,
  solarMeridiansPresentationFromScene,
  milkyWayPresentationFromScene,
  resolveMoonlightPresentationMode,
  solarEclipsePresentationFromScene,
  sublunarMarkerAppearanceFromScene,
  isSceneLayerEnabled,
} from "../config/v2/sceneConfig";
import { FLOODS_SOURCE_ID, VOLCANOES_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { SceneLayerSpec } from "./sceneLayerCreators";
import {
  DEFAULT_ASTRONOMY_PATH_THICKNESS,
  DEFAULT_SOLAR_ANALEMMA_STROKE_RGB,
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
  type AstronomyPathThicknessId,
} from "../core/astronomyOverlayStrokeAppearance";
import { normalizeSolarEclipsePresentation } from "../core/eclipse/solarEclipseAppearance";
import { normalizeLunarEclipsePresentation } from "../core/eclipse/lunarEclipseAppearance";
import { DEFAULT_LUNAR_LOCUS_STROKE_RGB } from "../core/lunarLocus";
import { normalizeSublunarMarkerAppearance } from "../core/sublunarMarkerAppearance";
import { resolveReferenceCityObserverLocation } from "../core/referenceCityObserver";
import { resolveReferenceFrameCivilTimeZone } from "../core/displayTimeReference";
import { plainDataEqual } from "../core/plainDataEqual";
import { REFERENCE_CITIES } from "../data/referenceCities";

const EQUIRECT_LAYER_NAMES: Readonly<Record<string, string>> = {
  globalCloudsIr: "Clouds",
  trueColorClouds: "Clouds in true colors",
  precipitation: "Rain and snow",
  seaTemperature: "Sea temperature",
  seaTemperatureAnomaly: "Warmer or colder sea",
  seaIce: "Sea ice",
  fireDanger: "Fire danger",
  drought: "Drought",
  airTemperature: "Temperature",
};

type OverlayPart = { zIndex: number; opacity: number };

/**
 * Every layer a configuration asks for, in composition order, as plain data. Equal plans build
 * identical registries, so comparing two plans is the whole of the "must the registry be rebuilt?"
 * question (ADR 0038).
 */
export type SceneLayerPlan = readonly SceneLayerSpec[];

/**
 * Resolves the authoritative {@link AppConfig.scene} into the layers to build. Composition order,
 * opacity, and the foundational base map follow {@link planSceneStackComposition}; layers do not
 * define stacking policy. This is the only place configuration reaches layer construction.
 */
export function planSceneLayers(config: AppConfig): SceneLayerPlan {
  const { baseMap, overlays } = planSceneStackComposition(config.scene);
  const specs: SceneLayerSpec[] = [];
  if (baseMap) {
    specs.push({
      kind: "baseMap",
      input: {
        sceneBaseMapId: config.scene.baseMap.id,
        opacity: baseMap.opacity,
        zIndex: baseMap.zIndex,
        presentation: getBaseMapPresentationForMapId(
          config.scene.baseMap.id,
          config.scene.baseMap.presentationByMapId,
          config.scene.baseMap.presentation,
        ),
      },
    });
  }
  for (const part of overlays) {
    const inst = config.scene.layers.find((l) => l.id === part.layerId);
    const spec = inst ? resolveSceneOverlaySpec(inst, part, config) : null;
    if (spec) {
      specs.push(spec);
    }
    if (part.layerId === "trueColorClouds" && spec?.kind === "dynamicEquirectRaster") {
      // By day the light of the sun falls on the picture, so the shading goes over it. At night the
      // satellites show how cold the clouds are, and the shading would hide that.
      const shading = overlays.find(({ layerId }) => layerId === "solarShading");
      const zIndex = Math.max(part.zIndex, shading?.zIndex ?? part.zIndex) + 0.5;
      specs.push({ ...spec, input: { ...spec.input, zIndex, part: "night" } });
    }
  }
  return specs;
}

export function sceneLayerPlansEqual(a: SceneLayerPlan, b: SceneLayerPlan): boolean {
  return plainDataEqual(a, b);
}

/**
 * Resolves one composited overlay from a scene row. Dispatch is by
 * {@link SceneLayerInstance#source} (e.g. `staticRaster`, `dynamicEquirectRaster`,
 * `dynamicPointFeatures`, `dynamicTracks`, `derived` product), not by layer id, so additional stack
 * rows do not require new branches here.
 */
export function resolveSceneOverlaySpec(
  inst: SceneLayerInstance,
  part: OverlayPart,
  config: AppConfig,
): SceneLayerSpec | null {
  const { zIndex, opacity } = part;
  const s = inst.source;
  if (s.kind === "staticRaster") {
    return {
      kind: "staticEquirectRaster",
      input: {
        sceneLayerId: inst.id,
        src: s.src,
        zIndex,
        opacity,
        staticEquirectOverlayReadabilityPresentation:
          config.scene.overlayReadability.perLayer?.staticEquirectOverlay,
      },
    };
  }
  if (s.kind === "dynamicEquirectRaster") {
    return {
      kind: "dynamicEquirectRaster",
      input: {
        sceneLayerId: inst.id,
        sourceId: s.sourceId,
        zIndex,
        opacity,
        name: EQUIRECT_LAYER_NAMES[inst.id],
      },
    };
  }
  if (s.kind === "dynamicPointFeatures" && s.sourceId === VOLCANOES_SOURCE_ID) {
    return {
      kind: "volcanoes",
      input: {
        sourceId: s.sourceId,
        zIndex,
        opacity,
        presentation: volcanoesPresentationFromScene(config.scene),
        pinNames: drawnPinNames(config),
      },
    };
  }
  if (s.kind === "dynamicPointFeatures" && s.sourceId === FLOODS_SOURCE_ID) {
    return {
      kind: "floods",
      input: {
        sourceId: s.sourceId,
        zIndex,
        opacity,
        presentation: floodsPresentationFromScene(config.scene),
        pinNames: drawnPinNames(config),
      },
    };
  }
  if (s.kind === "dynamicPointFeatures") {
    return {
      kind: "dynamicPointFeatures",
      input: {
        sceneLayerId: inst.id,
        sourceId: s.sourceId,
        zIndex,
        opacity,
        name: inst.id === "earthquakes" ? "Earthquakes" : undefined,
        presentation:
          inst.id === "earthquakes"
            ? earthquakePresentationFromScene(config.scene)
            : undefined,
      },
    };
  }
  if (s.kind === "dynamicTracks") {
    return {
      kind: "dynamicTracks",
      input: {
        sceneLayerId: inst.id,
        sourceId: s.sourceId,
        zIndex,
        opacity,
        name: inst.id === "orbitalTracks" ? "ISS orbital track" : undefined,
        presentation:
          inst.id === "orbitalTracks"
            ? issOrbitalPresentationFromScene(config.scene)
            : undefined,
      },
    };
  }
  if (s.kind === "dynamicScalarGrid") {
    return { kind: "aurora", input: { sourceId: s.sourceId, zIndex, opacity } };
  }
  if (s.kind === "derived") {
    return resolveDerivedOverlaySpec(s, { zIndex, opacity }, config);
  }
  return null;
}

/** Layers whose source is credited on the map, from the top row down. Those in one row share a source. */
const CREDIT_ROWS: readonly (readonly SceneContentId[])[] = [
  ["timeZones", "civilDates"],
  ["tectonicPlates"],
  ["oceanCurrents"],
  ["flightRoutes"],
  ["tropicalStorms"],
  ["liveFlight"],
  ["liveAircraft"],
];

/** How many credits stand above that of a layer. */
function creditRowOf(scene: SceneConfig, id: SceneContentId): number {
  const own = CREDIT_ROWS.findIndex((row) => row.includes(id));
  return CREDIT_ROWS.slice(0, own).filter((row) =>
    row.some((other) => isSceneLayerEnabled(scene, other)),
  ).length;
}

function utcHourFromOptionalParameters(
  parameters: Readonly<Record<string, unknown>> | undefined,
): number | undefined {
  if (!parameters) {
    return undefined;
  }
  const h = parameters.utcHour;
  if (typeof h === "number" && Number.isFinite(h)) {
    return h;
  }
  return undefined;
}

function lunarExtentHoursFromOptionalParameters(
  parameters: Readonly<Record<string, unknown>> | undefined,
  key: "pastHours" | "futureHours",
): number | undefined {
  if (!parameters) {
    return undefined;
  }
  const h = parameters[key];
  if (typeof h === "number" && Number.isFinite(h)) {
    return h;
  }
  return undefined;
}

function lunarStrokeCssFromOptionalParameters(
  parameters: Readonly<Record<string, unknown>> | undefined,
  key: "pastColor" | "futureColor",
): string | undefined {
  if (!parameters) {
    return undefined;
  }
  const c = parameters[key];
  return typeof c === "string" ? c : undefined;
}

function astronomyPathColorFromOptionalParameters(
  parameters: Readonly<Record<string, unknown>> | undefined,
  fallback: string,
): string {
  return normalizeAstronomyPathColorCss(parameters?.strokeColor, fallback);
}

function astronomyPathThicknessFromOptionalParameters(
  parameters: Readonly<Record<string, unknown>> | undefined,
): AstronomyPathThicknessId {
  return normalizeAstronomyPathThicknessId(
    parameters?.strokeThickness ?? DEFAULT_ASTRONOMY_PATH_THICKNESS,
  );
}

/** Place names the city-pin layer is drawing, for layers whose labels must keep clear of them. */
function resolveCityLabelHints(
  config: AppConfig,
): readonly { latDeg: number; lonDeg: number; name: string }[] {
  return isSceneLayerEnabled(config.scene, "cityPins") && config.pinPresentation.showLabels
    ? resolveShownPins(config)
    : [];
}

/** The pins that are switched on, whether or not their layer is. */
function resolveShownPins(
  config: AppConfig,
): readonly { latDeg: number; lonDeg: number; name: string }[] {
  return [
    ...resolveCitiesForPins(config).map((c) => ({
      latDeg: c.latitude,
      lonDeg: c.longitude,
      name: c.name,
    })),
    ...resolveEnabledCustomPinsForMap(config).map((p) => ({
      latDeg: p.latitude,
      lonDeg: p.longitude,
      name: p.label,
    })),
  ];
}

/** The same names, with how they are drawn. */
function drawnPinNames(config: AppConfig): DrawnPinNames {
  const { scale, labelMode, pinDateTimeDisplayMode } = config.pinPresentation;
  const citiesWithTime = new Set(resolveCitiesForPins(config).map(({ name }) => name));
  return {
    scale,
    pins: resolveCityLabelHints(config).map((pin) => ({
      ...pin,
      hasTime:
        labelMode === "cityAndTime" &&
        pinDateTimeDisplayMode !== "hidden" &&
        citiesWithTime.has(pin.name),
    })),
  };
}

function resolveDerivedOverlaySpec(
  source: Extract<SceneLayerInstance["source"], { kind: "derived" }>,
  part: OverlayPart,
  config: AppConfig,
): SceneLayerSpec | null {
  const { zIndex, opacity } = part;
  const utcH = utcHourFromOptionalParameters(source.parameters);
  switch (source.product) {
    case "solarDayNightShading": {
      const solarPresentation = solarEclipsePresentationFromScene(config.scene);
      return {
        kind: "solarShading",
        input: {
          zIndex,
          opacity,
          moonlightMode: resolveMoonlightPresentationMode(config.scene),
          emissiveNightLightsMode: config.scene.illumination.emissiveNightLights.mode,
          emissiveCompositionAssetId: config.scene.illumination.emissiveNightLights.assetId,
          emissivePresentationIntensity: config.scene.illumination.emissiveNightLights.presentation.intensity,
          emissiveDriverExponent: config.scene.illumination.emissiveNightLights.presentation.driverExponent,
          cloudParticipationMode: "off",
          cloudParticipationSourceId: config.scene.illumination.cloudParticipation.sourceId,
          cloudParticipationIntensity: config.scene.illumination.cloudParticipation.presentation.intensity,
          activeEclipseShadingEnabled: solarPresentation.activeEclipseShadingEnabled,
          activeEclipseShadingIntensity: solarPresentation.activeEclipseShadingIntensity,
        },
      };
    }
    case "latLonGrid":
      return {
        kind: "latLonGrid",
        input: {
          zIndex,
          opacity,
          gridReadabilityPresentation: config.scene.overlayReadability.perLayer?.grid,
        },
      };
    case "referenceAndCustomCityPins":
      return {
        kind: "cityPins",
        input: {
          cities: resolveCitiesForPins(config),
          customPins: resolveEnabledCustomPinsForMap(config),
          presentation: {
            ...config.pinPresentation,
            displayTimeMode: displayTimeModeFromTopBandTimeMode(config.displayTime.topBandMode),
          },
          cityNameFontAssetId: resolvePinCityNameTextFontAssetId(
            config.displayChromeLayout,
            config.pinPresentation,
          ),
          dateTimeFontAssetId: resolvePinDateTimeTextFontAssetId(
            config.displayChromeLayout,
            config.pinPresentation,
          ),
          options: {
            zIndex,
            opacity,
            cityPinsReadabilityPresentation: config.scene.overlayReadability.perLayer?.cityPins,
          },
        },
      };
    case "subsolarPoint":
      return {
        kind: "subsolarMarker",
        input: {
          zIndex,
          opacity,
          subsolarMarkerReadabilityPresentation: config.scene.overlayReadability.perLayer?.subsolarMarker,
        },
      };
    case "sublunarPoint":
      return {
        kind: "sublunarMarker",
        input: {
          zIndex,
          opacity,
          appearance: normalizeSublunarMarkerAppearance(source.parameters),
          observer: resolveReferenceCityObserverLocation(config.displayTime),
          sublunarMarkerReadabilityPresentation: config.scene.overlayReadability.perLayer?.sublunarMarker,
          earthShadowEnabled:
            (config.scene.layers.find((l) => l.id === "lunarEclipse")?.enabled ?? false) &&
            lunarEclipsePresentationFromScene(config.scene).showMoonEclipseShadow,
          earthShadowCueEnabled:
            (config.scene.layers.find((l) => l.id === "lunarEclipse")?.enabled ?? false) &&
            eclipseAlignmentPresentationFromScene(config.scene).enabled &&
            eclipseAlignmentPresentationFromScene(config.scene).lunarEnabled,
          alignment: eclipseAlignmentPresentationFromScene(config.scene),
        },
      };
    case "sublunarGroundTrack":
      return {
        kind: "lunarGroundTrack",
        input: {
          zIndex,
          opacity,
          pastHours: lunarExtentHoursFromOptionalParameters(source.parameters, "pastHours"),
          futureHours: lunarExtentHoursFromOptionalParameters(source.parameters, "futureHours"),
          pastColor: lunarStrokeCssFromOptionalParameters(source.parameters, "pastColor"),
          futureColor: lunarStrokeCssFromOptionalParameters(source.parameters, "futureColor"),
        },
      };
    case "timeZones":
      return {
        kind: "timeZones",
        input: {
          zIndex,
          opacity,
          presentation: timeZonesPresentationFromScene(config.scene),
          hour12: config.displayTime.topBandMode === "local12",
        },
      };
    case "civilDates":
      return {
        kind: "civilDates",
        input: {
          zIndex,
          opacity,
          presentation: civilDatesPresentationFromScene(config.scene),
          showCredit: !isSceneLayerEnabled(config.scene, "timeZones"),
        },
      };
    case "solarMeridians":
      return {
        kind: "solarMeridians",
        input: {
          zIndex,
          opacity,
          presentation: solarMeridiansPresentationFromScene(config.scene),
        },
      };
    case "countryBorders":
      return {
        kind: "countryBorders",
        input: {
          zIndex,
          opacity,
          presentation: countryBordersPresentationFromScene(config.scene),
        },
      };
    case "climateBands":
      return {
        kind: "climateBands",
        input: {
          zIndex,
          opacity,
          presentation: climateBandsPresentationFromScene(config.scene),
        },
      };
    case "dayLength":
      return {
        kind: "dayLength",
        input: {
          zIndex,
          opacity,
          presentation: dayLengthPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "tidalPull":
      return {
        kind: "tidalPull",
        input: {
          zIndex,
          opacity,
          presentation: tidalPullPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "locatorGrid":
      return {
        kind: "locatorGrid",
        input: {
          zIndex,
          opacity,
          presentation: locatorGridPresentationFromScene(config.scene),
        },
      };
    case "twilightLines":
      return {
        kind: "twilightLines",
        input: {
          zIndex,
          opacity,
          presentation: twilightLinesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "seasonLines":
      return {
        kind: "seasonLines",
        input: {
          zIndex,
          opacity,
          presentation: seasonLinesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "tectonicPlates":
      return {
        kind: "tectonicPlates",
        input: {
          zIndex,
          opacity,
          presentation: tectonicPlatesPresentationFromScene(config.scene),
          creditRow: creditRowOf(config.scene, "tectonicPlates"),
        },
      };
    case "oceanCurrents":
      return {
        kind: "oceanCurrents",
        input: {
          zIndex,
          opacity,
          presentation: oceanCurrentsPresentationFromScene(config.scene),
          creditRow: creditRowOf(config.scene, "oceanCurrents"),
        },
      };
    case "cityLabels":
      return {
        kind: "cityLabels",
        input: {
          zIndex,
          opacity,
          presentation: cityLabelsPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "routes":
      return {
        kind: "routes",
        input: {
          zIndex,
          opacity,
          presentation: routesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
          routes: resolvePinRoutes(config),
        },
      };
    case "opposites":
      return {
        kind: "opposites",
        input: {
          zIndex,
          opacity,
          presentation: oppositesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
          pins: resolveShownPins(config),
        },
      };
    case "shippingLanes":
      return {
        kind: "shippingLanes",
        input: {
          zIndex,
          opacity,
          presentation: shippingLanesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "satellites":
      return {
        kind: "satellites",
        input: {
          zIndex,
          opacity,
          presentation: satellitesPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
          issDrawn: isSceneLayerEnabled(config.scene, "orbitalTracks"),
        },
      };
    case "airPressure":
      return {
        kind: "airPressure",
        input: {
          zIndex,
          opacity,
          presentation: airPressurePresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "wind":
    case "jetStream":
    case "waves":
    case "seaCurrents":
      return {
        kind: source.product,
        input: { zIndex, opacity, presentation: flowPresentationFromScene(config.scene, source.product) },
      };
    case "airQuality":
      return {
        kind: "airQuality",
        input: {
          zIndex,
          opacity,
          presentation: airQualityPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
        },
      };
    case "lightning":
      return {
        kind: "lightning",
        input: { zIndex, opacity, presentation: lightningPresentationFromScene(config.scene) },
      };
    case "wildfires":
      return {
        kind: "wildfires",
        input: { zIndex, opacity, presentation: wildfiresPresentationFromScene(config.scene) },
      };
    case "tropicalStorms":
      return {
        kind: "tropicalStorms",
        input: {
          zIndex,
          opacity,
          presentation: tropicalStormsPresentationFromScene(config.scene),
          pinNames: drawnPinNames(config),
          creditRow: creditRowOf(config.scene, "tropicalStorms"),
        },
      };
    case "flightRoutes": {
      const presentation = flightRoutesPresentationFromScene(config.scene);
      return {
        kind: "flightRoutes",
        input: {
          zIndex,
          opacity,
          // City labels name nearly all the same cities.
          presentation: {
            ...presentation,
            showNames: presentation.showNames && !isSceneLayerEnabled(config.scene, "cityLabels"),
          },
          pinNames: drawnPinNames(config),
          creditRow: creditRowOf(config.scene, "flightRoutes"),
        },
      };
    }
    case "liveAircraft":
      return {
        kind: "liveAircraft",
        input: {
          zIndex,
          opacity,
          pinNames: drawnPinNames(config),
          creditRow: creditRowOf(config.scene, "liveAircraft"),
        },
      };
    case "liveFlight":
      return {
        kind: "liveFlight",
        input: {
          zIndex,
          opacity,
          pinNames: drawnPinNames(config),
          creditRow: creditRowOf(config.scene, "liveFlight"),
        },
      };
    case "lunarHorizon":
      return {
        kind: "lunarHorizon",
        input: {
          zIndex,
          opacity,
          presentation: lunarHorizonPresentationFromScene(config.scene),
        },
      };
    case "sublunarLocus":
      return {
        kind: "lunarLocus",
        input: {
          zIndex,
          opacity,
          strokeColor: astronomyPathColorFromOptionalParameters(
            source.parameters,
            DEFAULT_LUNAR_LOCUS_STROKE_RGB,
          ),
          nodesVisible: source.parameters?.nodesVisible !== false,
          strokeThickness: astronomyPathThicknessFromOptionalParameters(source.parameters),
          moonSize: sublunarMarkerAppearanceFromScene(config.scene).size,
        },
      };
    case "solarAnalemmaGroundTrack":
      return {
        kind: "solarAnalemma",
        input: {
          zIndex,
          opacity,
          ...(utcH !== undefined ? { utcHour: utcH } : {}),
          strokeColor: astronomyPathColorFromOptionalParameters(
            source.parameters,
            DEFAULT_SOLAR_ANALEMMA_STROKE_RGB,
          ),
          strokeThickness: astronomyPathThicknessFromOptionalParameters(source.parameters),
          solarAnalemmaReadabilityPresentation: config.scene.overlayReadability.perLayer?.solarAnalemma,
        },
      };
    case "planetaryObjects":
      return {
        kind: "planetaryObjects",
        input: {
          zIndex,
          opacity,
          presentation: planetaryObjectsPresentationFromScene(config.scene),
        },
      };
    case "milkyWay": {
      const observer = resolveReferenceCityObserverLocation(config.displayTime);
      const city = observer
        ? (REFERENCE_CITIES.find((c) => c.id === observer.cityId) ?? null)
        : null;
      return {
        kind: "milkyWay",
        input: {
          zIndex,
          opacity,
          presentation: milkyWayPresentationFromScene(config.scene),
          observer,
          cityName: city?.name,
          timeZone: resolveReferenceFrameCivilTimeZone(config.displayTime),
          cityLabelHints: resolveCityLabelHints(config),
        },
      };
    }
    case "solarEclipseLiveFootprint":
      return {
        kind: "solarEclipse",
        input: {
          zIndex,
          opacity,
          presentation: normalizeSolarEclipsePresentation(source.parameters),
          alignment: eclipseAlignmentPresentationFromScene(config.scene),
          labelsEnabled: eclipseInfoPresentationFromScene(config.scene).labelsEnabled,
          lunarPresentation: lunarEclipsePresentationFromScene(config.scene),
        },
      };
    case "lunarEclipseVisibility":
      return {
        kind: "lunarEclipse",
        input: {
          zIndex,
          opacity,
          presentation: normalizeLunarEclipsePresentation(source.parameters),
          alignment: eclipseAlignmentPresentationFromScene(config.scene),
          labelsEnabled: eclipseInfoPresentationFromScene(config.scene).labelsEnabled,
          solarPresentation: solarEclipsePresentationFromScene(config.scene),
          cityLabelHints: resolveCityLabelHints(config),
        },
      };
    default:
      return null;
  }
}
