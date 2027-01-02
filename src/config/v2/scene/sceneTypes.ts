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
 * The normalized scene document: its types, constants, and known stack ids.
 */

import type {
  EclipseAlignmentPresentation,
} from "../../../core/eclipse/eclipseAlignmentAppearance";
import type { EclipseInfoPresentation } from "../../../core/eclipse/eclipseInfoAppearance";
import type {
  ReferenceCityEclipsePresentation,
} from "../../../core/eclipse/referenceCityEclipseAppearance";
import type {
  BaseMapPresentationByMapId,
  BaseMapPresentationConfig,
} from "../../baseMapPresentation";
import type { SceneIlluminationConfig } from "./illumination";
import type { SceneOverlayReadabilityConfig } from "./overlayReadability";

/** Default base map id: maps to the shipped equirectangular world raster. */
export { DEFAULT_EQUIRECT_BASE_MAP_ID } from "../../baseMapAssetResolve";

export const DEFAULT_SCENE_PROJECTION_ID = "equirectangular";
export const DEFAULT_SCENE_VIEW_MODE = "fullWorldFixed" as const;
export const DEFAULT_SCENE_ORDERING_MODE = "user" as const;
export const SCENE_CONFIG_VERSION = 1 as const;

export type SceneViewMode = "fullWorldFixed";
export type SceneOrderingMode = "user";

export type BaseMapConfig = {
  id: string;
  visible: boolean;
  opacity?: number;
  /**
   * Visual-only tuning for the active base-map family (not per month file).
   * Omitted in partial input; always clamped in {@link normalizeSceneConfig}.
   */
  presentation?: BaseMapPresentationConfig;
  /**
   * Authoritative per-base-map-family visual tuning keyed by `baseMap.id`.
   * Month-aware families share one entry for the family id.
   */
  presentationByMapId?: BaseMapPresentationByMapId;
  styleVariant?: string;
  metadata?: Record<string, unknown>;
};

export type LayerSourceConfig =
  | {
      kind: "derived";
      product: string;
      parameters?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    }
  | { kind: "staticRaster"; src: string; metadata?: Record<string, unknown> }
  | {
      /** DLC-1: Model B dynamic equirect — durable lifecycle source id (not a CDN URL). */
      kind: "dynamicEquirectRaster";
      sourceId: string;
      metadata?: Record<string, unknown>;
    }
  | {
      /** DLC-2: Model B dynamic point features — durable lifecycle source id (not a CDN URL). */
      kind: "dynamicPointFeatures";
      sourceId: string;
      /** Earthquake presentation (LIB-059). Other point-feature sources may omit this. */
      parameters?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    }
  | {
      /** DLC-3: Model B dynamic tracks — durable lifecycle source id (not a CDN URL). */
      kind: "dynamicTracks";
      sourceId: string;
      /** ISS presentation (LIB-038). Other tracks sources may omit this. */
      parameters?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    }
  | {
      /** A grid of numbers over the world, by durable lifecycle source id. */
      kind: "dynamicScalarGrid";
      sourceId: string;
      metadata?: Record<string, unknown>;
    }
  | { kind: "custom"; config: Record<string, unknown> };

export type SceneLayerFamily =
  | "environment"
  | "astronomy"
  | "annotation"
  | "reference"
  | "mobility"
  | "custom";

export type SceneLayerType =
  | "environmentRaster"
  | "astronomyVector"
  | "referenceGrid"
  | "annotationPoints"
  | "staticRaster"
  | "custom";

export type SceneLayerInstance = {
  id: string;
  family: SceneLayerFamily;
  type: SceneLayerType;
  enabled: boolean;
  opacity?: number;
  order: number;
  source: LayerSourceConfig;
  presentation?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
};

export type SceneConfig = {
  version: 1;
  projectionId: string;
  viewMode: SceneViewMode;
  baseMap: BaseMapConfig;
  layers: readonly SceneLayerInstance[];
  orderingMode: SceneOrderingMode;
  /** Presentation-only illumination controls (resolved upstream of RenderPlan). */
  illumination: SceneIlluminationConfig;
  /**
   * Overlay legibility presentation: global veil/lift scaling in the shell, plus optional per-layer pilots
   * (`perLayer` keys in {@link SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS}).
   * Always present on normalized configs.
   */
  overlayReadability: SceneOverlayReadabilityConfig;
  /**
   * Observer-derived eclipse circumstances presentation (E4). Independent of
   * global solar/lunar map overlays. Always present on normalized configs.
   */
  eclipseCircumstances: ReferenceCityEclipsePresentation;
  /**
   * Live alignment / beam presentation (E5). Independent of eclipse geography
   * toggles. Always present on normalized configs.
   */
  eclipseAlignment: EclipseAlignmentPresentation;
  /**
   * Shared Eclipse System information/labels (E6). Independent of geography
   * masters. Always present on normalized configs.
   */
  eclipseInfo: EclipseInfoPresentation;
  metadata?: Record<string, unknown>;
};

export const SCENE_STACK_LAYER_IDS = [
  "airTemperature",
  "drought",
  "fireDanger",
  "seaTemperature",
  "seaTemperatureAnomaly",
  "seaIce",
  "trueColorClouds",
  "solarShading",
  "grid",
  "staticEquirectOverlay",
  "globalCloudsIr",
  "precipitation",
  "aurora",
  "milkyWay",
  "timeZones",
  "cityLabels",
  "routes",
  "opposites",
  "shippingLanes",
  "flightRoutes",
  "civilDates",
  "solarMeridians",
  "climateBands",
  "dayLength",
  "tidalPull",
  "locatorGrid",
  "twilightLines",
  "seasonLines",
  "oceanCurrents",
  "tectonicPlates",
  "countryBorders",
  "lunarHorizon",
  "solarEclipse",
  "lunarEclipse",
  "floods",
  "volcanoes",
  "tropicalStorms",
  "airPressure",
  "wind",
  "jetStream",
  "waves",
  "seaCurrents",
  "wildfires",
  "lightning",
  "airQuality",
  "liveAircraft",
  "liveFlight",
  "earthquakes",
  "orbitalTracks",
  "satellites",
  "planetaryObjects",
  "cityPins",
  "subsolarMarker",
  "lunarGroundTrack",
  "lunarLocus",
  "sublunarMarker",
  "solarAnalemma",
] as const;

export type SceneStackLayerId = (typeof SCENE_STACK_LAYER_IDS)[number];

/** Everything in the scene that can be switched on or off: the base map and each stack row. */
export type SceneContentId = "baseMap" | SceneStackLayerId;

/** On/off state for some of the scene's content; ids left out keep their current state. */
export type LayerEnablement = Readonly<Partial<Record<SceneContentId, boolean>>>;
