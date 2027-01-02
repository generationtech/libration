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

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { availableSetups, type Setup, type SetupTurns } from "../config/setupTurns";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import type { UserPreset } from "../config/v2/userPresetsPersistence";
import type { AppSession } from "./appFrame";
import { SetupTurner, type SetupTurnerState } from "./setupTurner";
import { showSetup } from "./workingV2Commit";

export type SetupTurnsUi = {
  settings: SetupTurns;
  /** The turn whose setup is shown. */
  shownIndex: number | null;
  setups: readonly Setup[];
  change: (settings: SetupTurns) => void;
  showNext: () => void;
  /** The user's own settings, under the setup shown. */
  ownConfig: () => LibrationConfigV2;
};

const TICK_MS = 1000;

/** `held` keeps the setup that is shown; `onShown` hears of another one after it is shown. */
export function useSetupTurns(
  session: AppSession,
  storage: Storage | null,
  presets: readonly UserPreset[],
  held: boolean,
  onShown: () => void,
): SetupTurnsUi {
  const { workingV2Ref, derivedAppConfigRef, registryRef, ownV2Ref } = session;
  const [turner] = useState(
    () =>
      new SetupTurner(
        storage,
        presets,
        (apply) => showSetup(workingV2Ref, derivedAppConfigRef, registryRef, ownV2Ref, apply),
        Date.now(),
      ),
  );
  const { settings, shown }: SetupTurnerState = useSyncExternalStore(
    turner.subscribe,
    turner.getState,
  );

  useEffect(() => turner.setPresets(presets), [presets, turner]);
  useEffect(onShown, [onShown, shown]);

  const runs = settings.on && !held;
  useEffect(() => {
    if (!runs) return;
    turner.restart(Date.now());
    const timer = window.setInterval(() => turner.tick(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [runs, turner]);

  return useMemo(
    () => ({
      settings,
      shownIndex: shown?.index ?? null,
      setups: availableSetups(presets),
      change: (next) => turner.change(next, Date.now()),
      showNext: () => turner.showNext(Date.now()),
      ownConfig: () => ownV2Ref.current ?? workingV2Ref.current,
    }),
    [ownV2Ref, presets, settings, shown, turner, workingV2Ref],
  );
}
