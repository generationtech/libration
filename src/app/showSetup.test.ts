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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "../config/v2/librationConfig";
import { addCustomPin } from "../config/v2/pins";
import { loadPersistedWorkingV2 } from "../config/v2/workingV2Persistence";
import { createLayerRegistryFromConfig } from "./bootstrap";
import { commitWorkingV2Update, deriveAppConfigFromV2, showSetup } from "./workingV2Commit";

type Updater = (draft: LibrationConfigV2) => void;

const largePins: Updater = (draft) => {
  draft.pins.presentation.scale = "large";
};
const otherPins: Updater = (draft) => {
  draft.pins.custom = [{ id: "far", label: "Far", latitude: 1, longitude: 2, enabled: true }];
};

describe("a setup over the user's own settings", () => {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  } as unknown as Storage;
  const start = () => {
    const workingV2Ref = { current: normalizeLibrationConfig(defaultLibrationConfigV2()) };
    const derivedAppConfigRef = { current: deriveAppConfigFromV2(workingV2Ref.current) };
    const registryRef = { current: createLayerRegistryFromConfig(derivedAppConfigRef.current) };
    const ownV2Ref = { current: null as LibrationConfigV2 | null };
    return {
      shown: () => workingV2Ref.current,
      own: () => ownV2Ref.current,
      show: (apply: Updater | null) =>
        showSetup(workingV2Ref, derivedAppConfigRef, registryRef, ownV2Ref, apply),
      commit: (updater: Updater, wholeInOwn?: boolean) =>
        commitWorkingV2Update(
          workingV2Ref,
          derivedAppConfigRef,
          registryRef,
          updater,
          ownV2Ref,
          wholeInOwn,
        ),
    };
  };

  beforeEach(() => {
    kept.clear();
    vi.stubGlobal("localStorage", storage);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stores nothing, and goes away without a trace", () => {
    const { shown, show, own } = start();
    const before = shown();
    show(largePins);
    show(otherPins);
    expect(shown().pins.presentation.scale).toBe(before.pins.presentation.scale);
    expect(shown().pins.custom).toHaveLength(1);
    expect(kept.size).toBe(0);
    show(null);
    expect(shown()).toEqual(before);
    expect(own()).toBeNull();
  });

  it("keeps a change that the setup does not decide", () => {
    const { shown, show, commit } = start();
    show(largePins);
    commit((draft) => addCustomPin(draft, { label: "Home", latitude: 35, longitude: 139 }));
    const [pin] = shown().pins.custom;
    expect(loadPersistedWorkingV2(storage)!.pins.custom).toEqual([pin]);
    expect(loadPersistedWorkingV2(storage)!.pins.presentation.scale).not.toBe("large");
    show(null);
    expect(shown().pins.custom).toEqual([pin]);
  });

  it("does not carry what the setup decides into the own settings", () => {
    const { shown, show, commit } = start();
    const own = shown();
    show((draft) => {
      largePins(draft);
      otherPins(draft);
    });
    commit((draft) => {
      draft.pins.presentation.scale = "small";
      addCustomPin(draft, { label: "Home", latitude: 35, longitude: 139 });
    });
    expect(shown().pins.custom).toHaveLength(2);
    expect(shown().pins.presentation.scale).toBe("small");
    expect(loadPersistedWorkingV2(storage)).toEqual(own);
  });

  it("takes a preset that the user chose into both, whole", () => {
    const { shown, show, commit } = start();
    show(largePins);
    commit((draft) => {
      largePins(draft);
      otherPins(draft);
    }, true);
    show(null);
    expect(shown().pins.presentation.scale).toBe("large");
    expect(loadPersistedWorkingV2(storage)).toEqual(shown());
  });
});
