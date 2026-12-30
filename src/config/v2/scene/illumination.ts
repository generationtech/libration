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
 * Moonlight, emissive night lights, and cloud participation: types, bounds, and normalization.
 */

import {
  type CloudParticipationPresentationMode,
  isCloudParticipationPresentationMode,
} from "../../../core/cloudParticipationPolicy";
import {
  CLOUD_PARTICIPATION_PRESENTATION_INTENSITY_MAX,
  CLOUD_PARTICIPATION_PRESENTATION_INTENSITY_MIN,
  DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY,
} from "../../../core/cloudParticipationPresentationDefaults";
import {
  type EmissiveNightLightsPresentationMode,
  isEmissiveNightLightsPresentationMode,
} from "../../../core/emissiveNightLightsPolicy";
import {
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY,
} from "../../../core/emissiveNightLightsPresentationDefaults";
import {
  type MoonlightPresentationMode,
  isMoonlightPresentationMode,
} from "../../../core/moonlightPolicy";
import {
  DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
  DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
  DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE,
} from "../../../core/sceneIlluminationPresentationDefaults";
import {
  resolveEmissiveCompositionAssetIdToCanonicalId,
} from "../../emissiveCompositionAssetResolve";
import { isPlainObject } from "./plainObject";
import type { SceneConfig } from "./sceneTypes";

/** Durable lifecycle source for Model A cloud participation (same as DLC-1 Model B). */
export const DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID = "global-clouds-ir-v1";

export type SceneMoonlightConfig = {
  mode: MoonlightPresentationMode;
};

/** User-facing tuning for emissive night-light read (normalized; always present on {@link SceneEmissiveNightLightsConfig}). */
export type SceneEmissiveNightLightsPresentationConfig = {
  /** Multiplies policy contribution after mode gain and gates; 0..4. */
  intensity: number;
  /**
   * Display-encoded luma lift on decoded Black Marble–class texels: `pow(linearLuma, exponent)`.
   * Lower reveals faint lights more strongly; higher preserves urban hotspots. Clamped 0.35..1.
   */
  driverExponent: number;
};

export const EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MIN = 0;
export const EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MAX = 4;
export const EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MIN = 0.35;
export const EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MAX = 1;

export const DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION: SceneEmissiveNightLightsPresentationConfig =
  Object.freeze({
    intensity: DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY,
    driverExponent: DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT,
  });

export function clampEmissiveNightLightsPresentationIntensity(n: number): number {
  if (!Number.isFinite(n)) {
    return DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY;
  }
  return Math.max(
    EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MIN,
    Math.min(EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MAX, n),
  );
}

export function clampEmissiveNightLightsDriverExponent(n: number): number {
  if (!Number.isFinite(n)) {
    return DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT;
  }
  return Math.max(
    EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MIN,
    Math.min(EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MAX, n),
  );
}

export type SceneEmissiveNightLightsConfig = {
  mode: EmissiveNightLightsPresentationMode;
  /** Durable semantic composition-input id; resolved via catalog in Phase 2 (not a base-map selector). */
  assetId: string;
  presentation: SceneEmissiveNightLightsPresentationConfig;
};

export type SceneCloudParticipationPresentationConfig = {
  /** Scales Model A cloud attenuation; clamped 0..2; default 1. */
  intensity: number;
};

export type SceneCloudParticipationConfig = {
  mode: CloudParticipationPresentationMode;
  /**
   * Durable lifecycle source id (equirect raster). Default {@link DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID}
   * (same fixture / feed as DLC-1 Model B).
   */
  sourceId: string;
  presentation: SceneCloudParticipationPresentationConfig;
};

export type SceneIlluminationConfig = {
  moonlight: SceneMoonlightConfig;
  emissiveNightLights: SceneEmissiveNightLightsConfig;
  /** DLC-4 Model A: modulate planetary illumination from lifecycle-prepared cloud opacity. */
  cloudParticipation: SceneCloudParticipationConfig;
};

function normalizeSceneEmissiveNightLightsPresentationInput(raw: unknown): SceneEmissiveNightLightsPresentationConfig {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION };
  }
  const iRaw = raw.intensity;
  const eRaw = raw.driverExponent;
  const intensity =
    typeof iRaw === "number" && Number.isFinite(iRaw)
      ? clampEmissiveNightLightsPresentationIntensity(iRaw)
      : DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY;
  const driverExponent =
    typeof eRaw === "number" && Number.isFinite(eRaw)
      ? clampEmissiveNightLightsDriverExponent(eRaw)
      : DEFAULT_EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT;
  return { intensity, driverExponent };
}

function normalizeSceneEmissiveNightLightsInput(raw: unknown): SceneEmissiveNightLightsConfig {
  if (!isPlainObject(raw)) {
    return {
      mode: DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
      assetId: resolveEmissiveCompositionAssetIdToCanonicalId(""),
      presentation: { ...DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION },
    };
  }
  const mode = isEmissiveNightLightsPresentationMode(raw.mode)
    ? raw.mode
    : DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE;
  const rawId = typeof raw.assetId === "string" ? raw.assetId : "";
  const assetId = resolveEmissiveCompositionAssetIdToCanonicalId(rawId);
  const presentation = normalizeSceneEmissiveNightLightsPresentationInput(
    "presentation" in raw ? raw.presentation : undefined,
  );
  return { mode, assetId, presentation };
}

export const DEFAULT_CLOUD_PARTICIPATION_PRESENTATION: SceneCloudParticipationPresentationConfig =
  Object.freeze({
    intensity: DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY,
  });

export function clampCloudParticipationPresentationIntensity(n: number): number {
  if (!Number.isFinite(n)) {
    return DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY;
  }
  return Math.max(
    CLOUD_PARTICIPATION_PRESENTATION_INTENSITY_MIN,
    Math.min(CLOUD_PARTICIPATION_PRESENTATION_INTENSITY_MAX, n),
  );
}

function normalizeSceneCloudParticipationPresentationInput(
  input: unknown,
): SceneCloudParticipationPresentationConfig {
  if (!isPlainObject(input)) {
    return { ...DEFAULT_CLOUD_PARTICIPATION_PRESENTATION };
  }
  const intensityRaw = input.intensity;
  const intensity =
    typeof intensityRaw === "number" && Number.isFinite(intensityRaw)
      ? clampCloudParticipationPresentationIntensity(intensityRaw)
      : DEFAULT_CLOUD_PARTICIPATION_PRESENTATION_INTENSITY;
  return { intensity };
}

function normalizeCloudParticipationSourceId(raw: unknown): string {
  if (typeof raw !== "string") {
    return DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID;
  }
  const trimmed = raw.trim();
  // Durable semantic ids only — reject URLs / empty.
  if (trimmed === "" || trimmed.includes("://") || /\s/.test(trimmed)) {
    return DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID;
  }
  return trimmed;
}

/**
 * Missing `cloudParticipation` → mode off (legacy illumination unchanged).
 * Unknown modes / bad source ids fall back to defaults.
 */
export function normalizeSceneCloudParticipationInput(
  input: unknown,
): SceneCloudParticipationConfig {
  if (!isPlainObject(input)) {
    return {
      mode: DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE,
      sourceId: DEFAULT_CLOUD_PARTICIPATION_SOURCE_ID,
      presentation: { ...DEFAULT_CLOUD_PARTICIPATION_PRESENTATION },
    };
  }
  const mode = isCloudParticipationPresentationMode(input.mode)
    ? input.mode
    : DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE;
  const sourceId = normalizeCloudParticipationSourceId(
    "sourceId" in input ? input.sourceId : undefined,
  );
  const presentation = normalizeSceneCloudParticipationPresentationInput(
    "presentation" in input ? input.presentation : undefined,
  );
  return { mode, sourceId, presentation };
}

/**
 * Persisted scenes without `illumination` keep prior moonlight appearance (`illustrative`).
 * Missing `emissiveNightLights` under `illumination` normalizes like a greenfield subtree:
 * {@link DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE}.
 * Missing `cloudParticipation` normalizes to {@link DEFAULT_SCENE_CLOUD_PARTICIPATION_PRESENTATION_MODE} (`off`).
 * {@link buildDefaultSceneConfig} uses illustrative moonlight and illustrative emissive night lights.
 */
export function normalizeSceneIlluminationInput(
  input: Record<string, unknown>,
): SceneIlluminationConfig {
  const legacyMoon = (): SceneMoonlightConfig => ({ mode: DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE });
  const emptyEmissive = (): SceneEmissiveNightLightsConfig =>
    normalizeSceneEmissiveNightLightsInput(undefined);
  const emptyCloud = (): SceneCloudParticipationConfig =>
    normalizeSceneCloudParticipationInput(undefined);

  if (!("illumination" in input)) {
    return {
      moonlight: legacyMoon(),
      emissiveNightLights: emptyEmissive(),
      cloudParticipation: emptyCloud(),
    };
  }
  const ill = input.illumination;
  if (!isPlainObject(ill)) {
    return {
      moonlight: legacyMoon(),
      emissiveNightLights: emptyEmissive(),
      cloudParticipation: emptyCloud(),
    };
  }
  let moonlight: SceneMoonlightConfig = legacyMoon();
  const ml = ill.moonlight;
  if (isPlainObject(ml) && isMoonlightPresentationMode(ml.mode)) {
    moonlight = { mode: ml.mode };
  } else if (isPlainObject(ml)) {
    moonlight = { mode: DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE };
  }
  const emissiveNightLights = normalizeSceneEmissiveNightLightsInput(
    "emissiveNightLights" in ill ? ill.emissiveNightLights : undefined,
  );
  const cloudParticipation = normalizeSceneCloudParticipationInput(
    "cloudParticipation" in ill ? ill.cloudParticipation : undefined,
  );
  return { moonlight, emissiveNightLights, cloudParticipation };
}

export function resolveMoonlightPresentationMode(scene: SceneConfig): MoonlightPresentationMode {
  return scene.illumination.moonlight.mode;
}
