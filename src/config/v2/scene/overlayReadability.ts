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
 * Overlay legibility scaling, global and per layer: types, bounds, normalization, and cloning.
 */

import { isPlainObject } from "./plainObject";
import type { SceneConfig } from "./sceneTypes";

/**
 * User-facing scaling of the derived overlay readability frame (post-process in the shell).
 * Defaults preserve shipped v1 + v1.1 + substrate behavior.
 */
export type SceneOverlayReadabilityPresentationConfig = {
  /**
   * Multiplies combined readability veil (subsolar + emissive policy) before overlay hints / filters.
   * Clamped 0..1.5; default 1.
   */
  readabilityVeilScale01: number;
  /**
   * Multiplies substrate-derived overlay lift scale before clamp to [substrate min, 1].
   * Clamped 0.65..1.35; default 1.
   */
  overlayLiftMultiplier01: number;
};

/**
 * Keys for optional per-stack-row overlay readability pilots (veil/lift scalars after the global shell frame).
 * Applied after global {@link SceneOverlayReadabilityConfig#presentation} when building that layer's hints.
 */
export const SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS = [
  "grid",
  "solarAnalemma",
  "subsolarMarker",
  "sublunarMarker",
  "cityPins",
  "staticEquirectOverlay",
] as const;

export type SceneOverlayReadabilityPerLayerPilotKey =
  (typeof SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS)[number];

/**
 * Optional per-stack-layer readability presentation (pilots for default stack rows).
 */
export type SceneOverlayReadabilityPerLayerMap = {
  grid?: SceneOverlayReadabilityPresentationConfig;
  solarAnalemma?: SceneOverlayReadabilityPresentationConfig;
  subsolarMarker?: SceneOverlayReadabilityPresentationConfig;
  sublunarMarker?: SceneOverlayReadabilityPresentationConfig;
  cityPins?: SceneOverlayReadabilityPresentationConfig;
  staticEquirectOverlay?: SceneOverlayReadabilityPresentationConfig;
};

export type SceneOverlayReadabilityConfig = {
  presentation: SceneOverlayReadabilityPresentationConfig;
  /** Omitted when empty or identity-only after normalization. */
  perLayer?: SceneOverlayReadabilityPerLayerMap;
};

export const OVERLAY_READABILITY_VEIL_SCALE_MIN = 0;
export const OVERLAY_READABILITY_VEIL_SCALE_MAX = 1.5;
export const OVERLAY_READABILITY_LIFT_MULT_MIN = 0.65;
export const OVERLAY_READABILITY_LIFT_MULT_MAX = 1.35;

export const DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION: SceneOverlayReadabilityPresentationConfig =
  Object.freeze({
    readabilityVeilScale01: 1,
    overlayLiftMultiplier01: 1,
  });

export function clampReadabilityVeilScale01(n: number): number {
  if (!Number.isFinite(n)) {
    return 1;
  }
  return Math.max(
    OVERLAY_READABILITY_VEIL_SCALE_MIN,
    Math.min(OVERLAY_READABILITY_VEIL_SCALE_MAX, n),
  );
}

export function clampOverlayLiftMultiplier01(n: number): number {
  if (!Number.isFinite(n)) {
    return 1;
  }
  return Math.max(
    OVERLAY_READABILITY_LIFT_MULT_MIN,
    Math.min(OVERLAY_READABILITY_LIFT_MULT_MAX, n),
  );
}

function normalizeOverlayReadabilityPresentationFields(
  pres: unknown,
  fallbacks: SceneOverlayReadabilityPresentationConfig,
): SceneOverlayReadabilityPresentationConfig {
  if (!isPlainObject(pres)) {
    return { ...fallbacks };
  }
  const vsRaw = pres.readabilityVeilScale01;
  const lmRaw = pres.overlayLiftMultiplier01;
  const readabilityVeilScale01 =
    typeof vsRaw === "number" && Number.isFinite(vsRaw)
      ? clampReadabilityVeilScale01(vsRaw)
      : fallbacks.readabilityVeilScale01;
  const overlayLiftMultiplier01 =
    typeof lmRaw === "number" && Number.isFinite(lmRaw)
      ? clampOverlayLiftMultiplier01(lmRaw)
      : fallbacks.overlayLiftMultiplier01;
  return { readabilityVeilScale01, overlayLiftMultiplier01 };
}

function isIdentityOverlayReadabilityPresentation(
  pres: SceneOverlayReadabilityPresentationConfig,
): boolean {
  return (
    pres.readabilityVeilScale01 === DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION.readabilityVeilScale01 &&
    pres.overlayLiftMultiplier01 === DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION.overlayLiftMultiplier01
  );
}

function normalizePerLayerOverlayReadabilityPilot(
  raw: unknown,
): SceneOverlayReadabilityPresentationConfig | undefined {
  if (!isPlainObject(raw)) {
    return undefined;
  }
  const normalized = normalizeOverlayReadabilityPresentationFields(
    raw,
    DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION,
  );
  return isIdentityOverlayReadabilityPresentation(normalized) ? undefined : normalized;
}

/** Keeps the per-layer entries `pick` returns a value for; undefined when there are none. */
function collectPerLayer(
  pick: (
    key: SceneOverlayReadabilityPerLayerPilotKey,
  ) => SceneOverlayReadabilityPresentationConfig | undefined,
): SceneOverlayReadabilityPerLayerMap | undefined {
  const perLayer: SceneOverlayReadabilityPerLayerMap = {};
  for (const key of SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS) {
    const presentation = pick(key);
    if (presentation !== undefined) {
      perLayer[key] = presentation;
    }
  }
  return Object.keys(perLayer).length > 0 ? perLayer : undefined;
}

export function normalizeSceneOverlayReadabilityInput(raw: unknown): SceneOverlayReadabilityConfig {
  if (!isPlainObject(raw)) {
    return { presentation: { ...DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION } };
  }
  const presentation = normalizeOverlayReadabilityPresentationFields(
    raw.presentation,
    DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION,
  );
  const pilots = isPlainObject(raw.perLayer) ? raw.perLayer : {};
  const perLayer = collectPerLayer((key) => normalizePerLayerOverlayReadabilityPilot(pilots[key]));
  return { presentation, ...(perLayer ? { perLayer } : {}) };
}

export function cloneSceneOverlayReadability(
  config: SceneOverlayReadabilityConfig,
): SceneOverlayReadabilityConfig {
  const perLayer = collectPerLayer((key) => {
    const presentation = config.perLayer?.[key];
    return presentation && { ...presentation };
  });
  return { presentation: { ...config.presentation }, ...(perLayer ? { perLayer } : {}) };
}

/** The per-layer scaling in effect: the layer's own values over the neutral defaults. */
export function perLayerOverlayReadabilityFromScene(
  scene: SceneConfig,
  layer: SceneOverlayReadabilityPerLayerPilotKey,
): SceneOverlayReadabilityPresentationConfig {
  return {
    ...DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION,
    ...scene.overlayReadability.perLayer?.[layer],
  };
}

export function applyOverlayReadabilityToScene(
  scene: SceneConfig,
  patch: Partial<SceneOverlayReadabilityPresentationConfig>,
): SceneConfig {
  const { overlayReadability } = scene;
  return {
    ...scene,
    overlayReadability: {
      ...overlayReadability,
      presentation: { ...overlayReadability.presentation, ...patch },
    },
  };
}

/** Edits one layer's own scaling; a layer back at the neutral defaults keeps no entry. */
export function applyPerLayerOverlayReadabilityToScene(
  scene: SceneConfig,
  layer: SceneOverlayReadabilityPerLayerPilotKey,
  patch: Partial<SceneOverlayReadabilityPresentationConfig>,
): SceneConfig {
  const next = { ...perLayerOverlayReadabilityFromScene(scene, layer), ...patch };
  const perLayer = collectPerLayer((key) => {
    const presentation = key === layer ? next : scene.overlayReadability.perLayer?.[key];
    return presentation && !isIdentityOverlayReadabilityPresentation(presentation)
      ? presentation
      : undefined;
  });
  return {
    ...scene,
    overlayReadability: {
      presentation: scene.overlayReadability.presentation,
      ...(perLayer ? { perLayer } : {}),
    },
  };
}
