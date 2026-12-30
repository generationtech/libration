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

import type { RefObject } from "react";
import { createLayerRegistryFromPlan } from "./bootstrap";
import type { AppConfig } from "../config/appConfig";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import {
  normalizeLibrationConfig,
  v2ToAppConfig,
} from "../config/v2/librationConfig";
import {
  getLocalStorageIfAvailable,
  persistWorkingV2,
} from "../config/v2/workingV2Persistence";
import type { LayerRegistry } from "../layers/LayerRegistry";
import { planSceneLayers, sceneLayerPlansEqual } from "../layers/sceneLayerPlan";

/** Derives runtime {@link AppConfig} from a normalized v2 document. */
export function deriveAppConfigFromV2(v2: LibrationConfigV2): AppConfig {
  return v2ToAppConfig(v2);
}

function applyCommittedWorkingV2(
  workingV2Ref: RefObject<LibrationConfigV2 | null>,
  derivedAppConfigRef: RefObject<AppConfig>,
  registryRef: RefObject<LayerRegistry>,
  next: LibrationConfigV2,
): void {
  workingV2Ref.current = next;

  const prevDerived = derivedAppConfigRef.current;
  const nextDerived = deriveAppConfigFromV2(next);
  derivedAppConfigRef.current = nextDerived;

  const nextPlan = planSceneLayers(nextDerived);
  if (!sceneLayerPlansEqual(planSceneLayers(prevDerived), nextPlan)) {
    registryRef.current = createLayerRegistryFromPlan(nextPlan);
  }

  persistWorkingV2(getLocalStorageIfAvailable(), next);
}

/**
 * Applies an in-place-style updater to a clone of the working v2 ref, re-normalizes,
 * updates derived AppConfig, and rebuilds the layer registry when the resolved layer plan changes
 * (ADR 0038).
 */
export function commitWorkingV2Update(
  workingV2Ref: RefObject<LibrationConfigV2 | null>,
  derivedAppConfigRef: RefObject<AppConfig>,
  registryRef: RefObject<LayerRegistry>,
  updater: (draft: LibrationConfigV2) => void,
): void {
  const prev = workingV2Ref.current;
  if (!prev) {
    return;
  }

  const draft = normalizeLibrationConfig(prev);
  updater(draft);
  const next = normalizeLibrationConfig(draft);
  applyCommittedWorkingV2(workingV2Ref, derivedAppConfigRef, registryRef, next);
}

/**
 * Replaces the working v2 document with a normalized snapshot (e.g. user preset load).
 * Same derived-config, registry, and working persistence path as {@link commitWorkingV2Update}.
 */
export function replaceWorkingV2FromSnapshot(
  workingV2Ref: RefObject<LibrationConfigV2 | null>,
  derivedAppConfigRef: RefObject<AppConfig>,
  registryRef: RefObject<LayerRegistry>,
  snapshot: LibrationConfigV2,
): void {
  if (!workingV2Ref.current) {
    return;
  }
  const next = normalizeLibrationConfig(snapshot);
  applyCommittedWorkingV2(workingV2Ref, derivedAppConfigRef, registryRef, next);
}
