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
 * Turns untrusted scene input into a complete {@link SceneConfig}, and copies one.
 */

import {
  normalizeEclipseAlignmentPresentation,
} from "../../../core/eclipse/eclipseAlignmentAppearance";
import { normalizeEclipseInfoPresentation } from "../../../core/eclipse/eclipseInfoAppearance";
import {
  normalizeReferenceCityEclipsePresentation,
} from "../../../core/eclipse/referenceCityEclipseAppearance";
import {
  DEFAULT_BASE_MAP_PRESENTATION,
  getBaseMapPresentationForMapId,
  normalizeBaseMapPresentation,
  normalizeBaseMapPresentationByMapId,
  setBaseMapPresentationForMapId,
} from "../../baseMapPresentation";
import { factoryBaseMapPresentationForMapId } from "../../baseMapAssetResolve";
import { defaultRowForLayerId, factoryScene } from "./factoryScene";
import { normalizeSceneIlluminationInput } from "./illumination";
import { normalizeLayerSourceParameters } from "./layerParameters";
import {
  cloneSceneOverlayReadability,
  normalizeSceneOverlayReadabilityInput,
} from "./overlayReadability";
import { isPlainObject } from "./plainObject";
import {
  type BaseMapConfig,
  DEFAULT_SCENE_ORDERING_MODE,
  DEFAULT_SCENE_PROJECTION_ID,
  DEFAULT_SCENE_VIEW_MODE,
  type LayerSourceConfig,
  SCENE_STACK_LAYER_IDS,
  type SceneConfig,
  type SceneLayerFamily,
  type SceneLayerInstance,
  type SceneLayerType,
  type SceneOrderingMode,
  type SceneViewMode,
} from "./sceneTypes";

/**
 * Shallow clone for preset / AppConfig snapshots.
 */
export function cloneSceneConfig(scene: SceneConfig): SceneConfig {
  return {
    version: 1,
    projectionId: scene.projectionId,
    viewMode: scene.viewMode,
    orderingMode: scene.orderingMode,
    baseMap: {
      ...scene.baseMap,
      metadata: scene.baseMap.metadata ? { ...scene.baseMap.metadata } : undefined,
      presentation: scene.baseMap.presentation
        ? { ...scene.baseMap.presentation }
        : { ...DEFAULT_BASE_MAP_PRESENTATION },
      presentationByMapId: scene.baseMap.presentationByMapId
        ? Object.fromEntries(
            Object.entries(scene.baseMap.presentationByMapId).map(([id, presentation]) => [
              id,
              { ...presentation },
            ]),
          )
        : undefined,
    },
    layers: scene.layers.map((L) => ({
      ...L,
      opacity: L.opacity,
      source: isPlainObject(L.source) ? ({ ...L.source } as LayerSourceConfig) : L.source,
      presentation: L.presentation ? { ...L.presentation } : undefined,
      metadata: L.metadata ? { ...L.metadata } : undefined,
    })),
    illumination: {
      moonlight: { mode: scene.illumination.moonlight.mode },
      emissiveNightLights: {
        mode: scene.illumination.emissiveNightLights.mode,
        assetId: scene.illumination.emissiveNightLights.assetId,
        presentation: { ...scene.illumination.emissiveNightLights.presentation },
      },
      cloudParticipation: {
        mode: scene.illumination.cloudParticipation.mode,
        sourceId: scene.illumination.cloudParticipation.sourceId,
        presentation: { ...scene.illumination.cloudParticipation.presentation },
      },
    },
    overlayReadability: cloneSceneOverlayReadability(scene.overlayReadability),
    eclipseCircumstances: normalizeReferenceCityEclipsePresentation(scene.eclipseCircumstances),
    eclipseAlignment: normalizeEclipseAlignmentPresentation(scene.eclipseAlignment),
    eclipseInfo: normalizeEclipseInfoPresentation(scene.eclipseInfo),
    metadata: scene.metadata ? { ...scene.metadata } : undefined,
  };
}

function clampOpacity(n: number): number {
  if (!Number.isFinite(n)) {
    return 1;
  }
  return Math.max(0, Math.min(1, n));
}

function normalizeBaseMap(input: unknown): BaseMapConfig {
  const d = factoryScene().baseMap;
  if (!isPlainObject(input)) {
    return { ...d };
  }
  const id = typeof input.id === "string" && input.id.trim() !== "" ? input.id.trim() : d.id;
  const vis =
    typeof input.visible === "boolean" ? input.visible : d.visible;
  let opacity: number | undefined;
  const oRaw = input.opacity;
  if (typeof oRaw === "number" && Number.isFinite(oRaw)) {
    opacity = clampOpacity(oRaw);
  }
  const styleVariant =
    typeof input.styleVariant === "string" && input.styleVariant.trim() !== ""
      ? input.styleVariant.trim()
      : undefined;
  const presentation = isPlainObject(input.presentation)
    ? normalizeBaseMapPresentation(input.presentation)
    : factoryBaseMapPresentationForMapId(id);
  const presentationByMapIdFromInput = normalizeBaseMapPresentationByMapId(
    isPlainObject(input) ? input.presentationByMapId : undefined,
  );
  const effectivePresentation = getBaseMapPresentationForMapId(
    id,
    presentationByMapIdFromInput,
    presentation,
  );
  const presentationByMapId = setBaseMapPresentationForMapId(
    presentationByMapIdFromInput,
    id,
    effectivePresentation,
  );
  return {
    id,
    visible: vis,
    presentation: effectivePresentation,
    presentationByMapId,
    ...(opacity !== undefined ? { opacity } : { opacity: 1 }),
    ...(styleVariant !== undefined ? { styleVariant } : {}),
  };
}

/** Lifecycle source used when a dynamic source names no id. */
const DEFAULT_DYNAMIC_SOURCE_ID = {
  dynamicEquirectRaster: "global-clouds-ir-v1",
  dynamicPointFeatures: "usgs-earthquakes-v1",
  dynamicTracks: "iss-orbital-track-v1",
  dynamicScalarGrid: "noaa-aurora-forecast-v1",
} as const;

/** Reads a stored source; undefined when it is missing or malformed. */
function parseLayerSource(raw: unknown): LayerSourceConfig | undefined {
  if (!isPlainObject(raw)) {
    return undefined;
  }
  const parameters = isPlainObject(raw.parameters) ? { parameters: { ...raw.parameters } } : {};
  switch (raw.kind) {
    case "derived":
      return typeof raw.product === "string"
        ? { kind: "derived", product: raw.product, ...parameters }
        : undefined;
    case "staticRaster":
      return typeof raw.src === "string"
        ? { kind: "staticRaster", src: raw.src.trim() || "/maps/world-equirectangular.jpg" }
        : undefined;
    case "dynamicEquirectRaster":
    case "dynamicPointFeatures":
    case "dynamicTracks":
    case "dynamicScalarGrid": {
      if (typeof raw.sourceId !== "string") {
        return undefined;
      }
      const sourceId = raw.sourceId.trim().toLowerCase() || DEFAULT_DYNAMIC_SOURCE_ID[raw.kind];
      return raw.kind === "dynamicEquirectRaster" || raw.kind === "dynamicScalarGrid"
        ? { kind: raw.kind, sourceId }
        : { kind: raw.kind, sourceId, ...parameters };
    }
    case "custom":
      return { kind: "custom", config: isPlainObject(raw.config) ? { ...raw.config } : {} };
    default:
      return undefined;
  }
}

function parseLayerInstance(raw: unknown): SceneLayerInstance | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  const id = raw.id;
  if (typeof id !== "string" || id.trim() === "") {
    return null;
  }
  const idNorm = id.trim();
  const defaultRow = defaultRowForLayerId(idNorm);
  const en =
    typeof raw.enabled === "boolean" ? raw.enabled : (defaultRow?.enabled ?? true);
  const or = raw.order;
  const order = typeof or === "number" && Number.isFinite(or) ? or : 0;
  const fam = raw.family;
  const family: SceneLayerFamily =
    fam === "environment" ||
    fam === "astronomy" ||
    fam === "annotation" ||
    fam === "reference" ||
    fam === "mobility" ||
    fam === "custom"
      ? fam
      : (defaultRow?.family ?? "custom");
  const typ = raw.type;
  const type: SceneLayerType =
    typ === "environmentRaster" ||
    typ === "astronomyVector" ||
    typ === "referenceGrid" ||
    typ === "annotationPoints" ||
    typ === "staticRaster" ||
    typ === "custom"
      ? typ
      : (defaultRow?.type ?? "custom");
  const source = normalizeLayerSourceParameters(
    parseLayerSource(raw.source) ?? defaultRow?.source ?? { kind: "custom", config: { layerId: idNorm } },
  );
  let opacity: number | undefined;
  if (typeof raw.opacity === "number" && Number.isFinite(raw.opacity)) {
    opacity = clampOpacity(raw.opacity);
  }
  return {
    id: idNorm,
    family,
    type,
    enabled: en,
    ...(opacity !== undefined
      ? { opacity }
      : { opacity: defaultRow?.opacity ?? 1 }),
    order,
    source,
  };
}

/**
 * Coerces partial / unknown `scene` input into a normalized {@link SceneConfig}. Missing rows and
 * missing fields take their factory values.
 */
export function normalizeSceneConfig(input: unknown): SceneConfig {
  if (!isPlainObject(input)) {
    return factoryScene();
  }
  const ver = input.version;
  if (ver !== 1) {
    return factoryScene();
  }
  const proj = input.projectionId;
  const projectionId =
    typeof proj === "string" && proj.trim() !== "" ? proj.trim() : DEFAULT_SCENE_PROJECTION_ID;
  const vm = input.viewMode;
  const viewMode: SceneViewMode = vm === "fullWorldFixed" ? "fullWorldFixed" : DEFAULT_SCENE_VIEW_MODE;
  const om = input.orderingMode;
  const orderingMode: SceneOrderingMode = om === "user" ? "user" : DEFAULT_SCENE_ORDERING_MODE;
  const baseMap = normalizeBaseMap(input.baseMap);
  const layersRaw = input.layers;
  const parsed: SceneLayerInstance[] = [];
  if (Array.isArray(layersRaw)) {
    for (const item of layersRaw) {
      const p = parseLayerInstance(item);
      if (p) {
        parsed.push(p);
      }
    }
  }
  const byId = new Map(parsed.map((l) => [l.id, l] as const));
  const mergedKnownRows: SceneLayerInstance[] = SCENE_STACK_LAYER_IDS.map(
    (id) => byId.get(id) ?? defaultRowForLayerId(id)!,
  );
  const knownIds = new Set<string>(SCENE_STACK_LAYER_IDS);
  const mergedAdditionalRows: SceneLayerInstance[] = parsed
    .filter((row) => !knownIds.has(row.id))
    .map((row) => ({ ...row, opacity: row.opacity ?? 1 }));
  const merged: SceneLayerInstance[] = [...mergedKnownRows, ...mergedAdditionalRows];
  const metadata = isPlainObject(input.metadata) ? { ...input.metadata } : undefined;
  const illumination = normalizeSceneIlluminationInput(input);
  const overlayReadability = normalizeSceneOverlayReadabilityInput(input.overlayReadability);
  const eclipseCircumstances = normalizeReferenceCityEclipsePresentation(
    isPlainObject(input.eclipseCircumstances) ? input.eclipseCircumstances : undefined,
  );
  const eclipseAlignment = normalizeEclipseAlignmentPresentation(
    isPlainObject(input.eclipseAlignment) ? input.eclipseAlignment : undefined,
  );
  const eclipseInfo = normalizeEclipseInfoPresentation(
    isPlainObject(input.eclipseInfo) ? input.eclipseInfo : undefined,
  );
  return {
    version: 1,
    projectionId,
    viewMode,
    orderingMode,
    baseMap: { ...baseMap, opacity: baseMap.opacity ?? 1 },
    layers: merged,
    illumination,
    overlayReadability,
    eclipseCircumstances,
    eclipseAlignment,
    eclipseInfo,
    ...(metadata ? { metadata } : {}),
  };
}

