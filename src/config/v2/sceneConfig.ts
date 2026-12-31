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
 * SceneConfig v1: the normalized scene inside `LibrationConfigV2`, and the entry point for everything
 * that reads or edits it. Import from here; the modules under `scene/` are its implementation.
 */

export * from "./scene/enablement";
export * from "./scene/illumination";
export * from "./scene/layerPresentation";
export * from "./scene/sceneTypes";
export {
  DEFAULT_AURORA_LAYER_OPACITY,
  DEFAULT_CLOUDS_LAYER_OPACITY,
  DEFAULT_PRECIPITATION_LAYER_OPACITY,
} from "./scene/factoryScene";
export { cloneSceneConfig, normalizeSceneConfig } from "./scene/normalizeScene";
export {
  type SceneOverlayReadabilityPresentationConfig,
  SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS,
  type SceneOverlayReadabilityPerLayerPilotKey,
  type SceneOverlayReadabilityPerLayerMap,
  type SceneOverlayReadabilityConfig,
  OVERLAY_READABILITY_VEIL_SCALE_MIN,
  OVERLAY_READABILITY_VEIL_SCALE_MAX,
  OVERLAY_READABILITY_LIFT_MULT_MIN,
  OVERLAY_READABILITY_LIFT_MULT_MAX,
  DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION,
  clampReadabilityVeilScale01,
  clampOverlayLiftMultiplier01,
  applyOverlayReadabilityToScene,
  applyPerLayerOverlayReadabilityToScene,
  perLayerOverlayReadabilityFromScene,
} from "./scene/overlayReadability";

export {
  BASE_MAP_OPTION_CATEGORY_ORDER,
  EQUIRECT_BASE_MAP_OPTIONS,
  calendarMonthUtc1To12FromUnixMs,
  canonicalEquirectBaseMapIdForPersistence,
  getEquirectBaseMapCatalogEntry,
  getEquirectBaseMapOptionForId,
  resolveEquirectBaseMapImageSrc,
  resolveEquirectBaseMapAsset,
  SUPPORTED_EQUIRECT_BASE_MAP_IDS,
} from "../baseMapAssetResolve";
export type { BaseMapOption, BaseMapResolveContext } from "../baseMapAssetResolve";
export { sortSceneLayersForRender, zIndexForSceneStackIndex } from "../sceneLayerOrder";
export {
  type BaseMapPresentationByMapId,
  type BaseMapPresentationConfig,
  DEFAULT_BASE_MAP_PRESENTATION,
  baseMapPresentationEqual,
  baseMapPresentationToCssFilterString,
  clampBaseMapOpacity,
  getBaseMapPresentationForMapId,
  normalizeBaseMapPresentation,
  normalizeBaseMapPresentationByMapId,
  resolveEffectiveBaseMapPresentation,
  setBaseMapPresentationForMapId,
} from "../baseMapPresentation";
export {
  planSceneStackComposition,
  type SceneBaseMapCompositePart,
  type SceneOverlayCompositePart,
  type SceneStackCompositionPlan,
} from "../sceneStackComposition";
export {
  LUNAR_GROUND_TRACK_EXTENT_HOURS,
  DEFAULT_LUNAR_GROUND_TRACK_PAST_HOURS,
  DEFAULT_LUNAR_GROUND_TRACK_FUTURE_HOURS,
  type LunarGroundTrackExtentHours,
} from "../../core/lunarGroundTrack";
export {
  DEFAULT_LUNAR_GROUND_TRACK_STROKE_COLOR,
  DEFAULT_LUNAR_GROUND_TRACK_PAST_COLOR,
  DEFAULT_LUNAR_GROUND_TRACK_FUTURE_COLOR,
  normalizeLunarGroundTrackStrokeCss,
} from "../../core/lunarGroundTrackAppearance";
export {
  DEFAULT_EMISSIVE_COMPOSITION_ASSET_ID as DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID,
} from "../emissiveCompositionAssetResolve";
export {
  isEmissiveNightLightsPresentationMode,
  type EmissiveNightLightsPresentationMode,
} from "../../core/emissiveNightLightsPolicy";
export { isMoonlightPresentationMode, type MoonlightPresentationMode } from "../../core/moonlightPolicy";
export {
  isCloudParticipationPresentationMode,
  type CloudParticipationPresentationMode,
} from "../../core/cloudParticipationPolicy";
export {
  DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
  DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
  DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE,
} from "../../core/sceneIlluminationPresentationDefaults";
export {
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY,
} from "../../core/emissiveNightLightsPresentationDefaults";
