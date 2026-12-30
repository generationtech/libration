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

import { describe, expect, it } from "vitest";
import {
  cloneV2,
  defaultLibrationConfigV2,
  type LibrationConfigV2,
} from "../config/v2/librationConfig";
import { applyLayerEnablementToScene, isSceneLayerEnabled } from "../config/v2/sceneConfig";
import {
  createConfigHistory,
  recordConfigChange,
  redoConfigChange,
  undoConfigChange,
} from "./configHistory";

function session() {
  const history = createConfigHistory();
  let config = cloneV2(defaultLibrationConfigV2());
  let nowMs = 0;
  const commit = (updater: (draft: LibrationConfigV2) => void): void => {
    const draft = cloneV2(config);
    updater(draft);
    config = cloneV2(draft);
  };
  return {
    history,
    get config() {
      return config;
    },
    edit(updater: (draft: LibrationConfigV2) => void, afterMs = 5000): void {
      const before = config;
      nowMs += afterMs;
      commit(updater);
      recordConfigChange(history, before, config, nowMs);
    },
    commit,
    undo: () => commit((draft) => undoConfigChange(history, draft)),
    redo: () => commit((draft) => redoConfigChange(history, draft)),
  };
}

const setReadoutSize = (size: number) => (draft: LibrationConfigV2) => {
  draft.chrome.layout.bottomTimeStackSizeMultiplier = size;
};

describe("config history", () => {
  it("takes edits back one at a time and puts them in again", () => {
    const s = session();
    const first = s.config;
    s.edit((draft) => {
      draft.scene = applyLayerEnablementToScene(draft.scene, { earthquakes: true });
    });
    s.edit(setReadoutSize(1.5));
    const last = s.config;

    s.undo();
    expect(isSceneLayerEnabled(s.config.scene, "earthquakes")).toBe(true);
    s.undo();
    expect(s.config).toEqual(first);
    s.undo();
    expect(s.config).toEqual(first);

    s.redo();
    s.redo();
    expect(s.config).toEqual(last);
    s.redo();
    expect(s.config).toEqual(last);
  });

  it("restores settings that were absent, and lists that changed length", () => {
    const s = session();
    const first = s.config;
    s.edit((draft) => {
      draft.chrome.layout.defaultTextFontAssetId = "computer";
      draft.pins.custom = [
        { id: "a", label: "A", latitude: 1, longitude: 2, enabled: true },
      ];
    });
    s.undo();
    expect(s.config).toEqual(first);
    expect("defaultTextFontAssetId" in s.config.chrome.layout).toBe(false);
  });

  it("counts one drag of a slider as one step", () => {
    const s = session();
    const first = s.config;
    s.edit(setReadoutSize(1.1));
    s.edit(setReadoutSize(1.2), 50);
    s.edit(setReadoutSize(1.3), 50);
    s.undo();
    expect(s.config).toEqual(first);
    s.redo();
    expect(s.config.chrome.layout.bottomTimeStackSizeMultiplier).toBe(1.3);
    // The step just redone is not the start of another drag.
    s.edit(setReadoutSize(1.4), 50);
    s.undo();
    expect(s.config.chrome.layout.bottomTimeStackSizeMultiplier).toBe(1.3);
  });

  it("forgets what was undone once something else is edited", () => {
    const s = session();
    s.edit(setReadoutSize(1.1));
    s.undo();
    s.edit(setReadoutSize(1.4));
    expect(s.history.undone).toHaveLength(0);
  });

  it("leaves the time shown and later changes to other settings alone", () => {
    const s = session();
    s.edit(setReadoutSize(1.1));
    s.edit((draft) => {
      draft.data.mode = "demo";
      draft.data.demoTime.startIsoUtc = "2031-01-01T00:00:00.000Z";
      draft.chrome.layout.skyPanelVisible = true;
    });
    expect(s.history.done).toHaveLength(1);
    s.undo();
    expect(s.config.chrome.layout.bottomTimeStackSizeMultiplier).not.toBe(1.1);
    expect(s.config.data.demoTime.startIsoUtc).toBe("2031-01-01T00:00:00.000Z");
    expect(s.config.chrome.layout.skyPanelVisible).toBe(true);
  });

  it("keeps the last hundred steps", () => {
    const s = session();
    for (let i = 0; i < 105; i += 1) {
      s.edit(setReadoutSize(i % 2 ? 1.1 : 1.2));
    }
    expect(s.history.done).toHaveLength(100);
  });
});
