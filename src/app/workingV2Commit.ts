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
import { repeatChanges, settingChanges } from "../config/v2/settingChanges";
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

type Updater = (draft: LibrationConfigV2) => void;

function updated(config: LibrationConfigV2, updater: Updater): LibrationConfigV2 {
  const draft = normalizeLibrationConfig(config);
  updater(draft);
  return normalizeLibrationConfig(draft);
}

/** Rebuilds the layer registry only when the resolved layer plan changes (ADR 0038). */
function show(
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
}

/**
 * Applies an in-place-style updater to a clone of the working v2 ref, re-normalizes, shows the
 * result, and stores it.
 *
 * While setups take turns, `ownV2Ref` holds the user's own settings, and those are stored instead
 * (ADR 0071). They get the changes that the setup does not decide, or with `wholeInOwn` all that
 * the updater does.
 */
export function commitWorkingV2Update(
  workingV2Ref: RefObject<LibrationConfigV2 | null>,
  derivedAppConfigRef: RefObject<AppConfig>,
  registryRef: RefObject<LayerRegistry>,
  updater: Updater,
  ownV2Ref: RefObject<LibrationConfigV2 | null> = { current: null },
  wholeInOwn = false,
): void {
  const prev = workingV2Ref.current;
  if (!prev) {
    return;
  }
  const next = updated(prev, updater);
  show(workingV2Ref, derivedAppConfigRef, registryRef, next);
  const own = ownV2Ref.current;
  if (own) {
    ownV2Ref.current = updated(
      own,
      wholeInOwn ? updater : (draft) => repeatChanges(draft, settingChanges(prev, next)),
    );
  }
  persistWorkingV2(getLocalStorageIfAvailable(), ownV2Ref.current ?? next);
}

/** Shows a setup over the user's own settings, or only those when it is null. Stores nothing. */
export function showSetup(
  workingV2Ref: RefObject<LibrationConfigV2>,
  derivedAppConfigRef: RefObject<AppConfig>,
  registryRef: RefObject<LayerRegistry>,
  ownV2Ref: RefObject<LibrationConfigV2 | null>,
  apply: Updater | null,
): void {
  const own = ownV2Ref.current ?? workingV2Ref.current;
  ownV2Ref.current = apply && own;
  show(workingV2Ref, derivedAppConfigRef, registryRef, apply ? updated(own, apply) : own);
}
