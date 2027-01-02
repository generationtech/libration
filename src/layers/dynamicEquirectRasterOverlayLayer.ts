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
 * Model B Clouds overlay. Reads sync-prepared lifecycle views only — never fetches in getState.
 * Paint follows live provenance: fixture never paints unless a DEV hatch is set.
 */

import { SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED } from "../config/sceneLayerOrder";
import {
  getOverlayReadabilityFrameOrCompute,
} from "../core/overlayReadabilityFrame";
import {
  cloudsShouldPaint,
  originStampFromPreparedEquirect,
  resolveCloudsProvenance,
} from "../lifecycle/cloudProvenance";
import { getDynamicDataLifecycleAttachment } from "../lifecycle/dynamicDataLifecycleHost";
import { GLOBAL_CLOUDS_IR_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import type { DynamicSourceId } from "../lifecycle/dynamicSnapshotTypes";
import type { Layer, LayerState, TimeContext, UpdatePolicy } from "./types";
import {
  EQUIRECTANGULAR_RASTER_KIND,
  type EquirectangularRasterPayload,
} from "./rasterPayload";

const updatePolicy: UpdatePolicy = { type: "onDemand" };

export function runtimeIdForDynamicEquirectSceneLayer(sceneLayerId: string): string {
  return `layer.dynamicEquirectRaster.${sceneLayerId}`;
}

export type CreateDynamicEquirectRasterOverlayLayerOptions = {
  /** {@link SceneLayerInstance.id} — names the runtime layer id. */
  sceneLayerId: string;
  /** Durable lifecycle source id (SceneConfig `source.sourceId`). */
  sourceId: DynamicSourceId;
  zIndex?: number;
  opacity?: number;
  name?: string;
  /** Draws what the source has for above the shading of the night (`nightSrc`). */
  part?: "night";
};

/**
 * Full-viewport equirectangular raster driven by lifecycle-prepared bytes.
 * Invisible when no prepared view exists for the product instant.
 */
export function createDynamicEquirectRasterOverlayLayer(
  options: CreateDynamicEquirectRasterOverlayLayerOptions,
): Layer {
  const opacity = options.opacity ?? 1;
  const zIndex = options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED;
  const { sourceId, part } = options;
  const id =
    runtimeIdForDynamicEquirectSceneLayer(options.sceneLayerId) + (part === undefined ? "" : `.${part}`);

  return {
    id,
    name: options.name ?? "Dynamic equirect overlay",
    enabled: true,
    zIndex,
    type: "raster",
    updatePolicy,
    getState(time: TimeContext): LayerState {
      const attachment = getDynamicDataLifecycleAttachment(time);
      const prepared = attachment?.getPreparedEquirectRaster(sourceId) ?? null;
      const src = part === "night" ? prepared?.nightSrc : prepared?.src;
      if (prepared === null || src === undefined) {
        return {
          visible: false,
          opacity,
          data: null,
          metadata: {
            dynamicSourceId: sourceId,
            reason: "missing-prepared-view",
          },
        };
      }

      const life = attachment?.getLifecycleState(sourceId).state ?? "idle";
      const provenance = resolveCloudsProvenance({
        originStamp: originStampFromPreparedEquirect(prepared),
        acquiredAtMs: prepared.acquiredAtMs,
        validTimeMs: prepared.validTimeMs,
        productUtcMs: time.now,
        lifecycleState: life,
        versionId: prepared.versionId,
      });
      const allowFixturePaint =
        sourceId === GLOBAL_CLOUDS_IR_SOURCE_ID &&
        prepared.devAllowFixturePaint === true;
      if (
        sourceId === GLOBAL_CLOUDS_IR_SOURCE_ID &&
        !cloudsShouldPaint(provenance, { allowFixturePaint })
      ) {
        return {
          visible: false,
          opacity,
          data: null,
          metadata: {
            dynamicSourceId: sourceId,
            reason: "clouds-not-paintable",
            origin: provenance.origin,
            validTimeMs: prepared.validTimeMs,
            acquiredAtMs: prepared.acquiredAtMs,
          },
        };
      }

      const frame = getOverlayReadabilityFrameOrCompute(time);
      const data: EquirectangularRasterPayload = {
        kind: EQUIRECTANGULAR_RASTER_KIND,
        src,
        readability: {
          nightVeil01: frame.globalReadabilityVeil01,
          overlayReadabilityLiftScale01: frame.substrateOverlayReadabilityLiftScale01,
        },
        ...(prepared.colorMapGrid !== undefined ? { colorMapGrid: prepared.colorMapGrid } : {}),
        ...(prepared.airTemperature !== undefined ? { airTemperature: prepared.airTemperature } : {}),
      };
      return {
        visible: true,
        opacity,
        data,
        metadata: {
          dynamicSourceId: prepared.sourceId,
          versionId: prepared.versionId,
          validTimeMs: prepared.validTimeMs,
          acquiredAtMs: prepared.acquiredAtMs,
          freshness: prepared.freshness,
          origin: provenance.origin,
          ...(prepared.coverageKind !== undefined
            ? { coverageKind: prepared.coverageKind }
            : {}),
          ...(prepared.attribution !== undefined
            ? { attribution: prepared.attribution }
            : {}),
        },
      };
    },
  };
}
