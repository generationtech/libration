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

import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import type { SceneConfig } from "../../config/v2/sceneConfig";

export type UpdateConfig = (updater: (draft: LibrationConfigV2) => void) => void;

/** Applies one scene edit to the current document. */
export type EditScene = (mutate: (scene: SceneConfig) => SceneConfig) => void;

/** The scene editor for a panel, or undefined when the panel is read-only. */
export function sceneEditor(updateConfig: UpdateConfig | undefined): EditScene | undefined {
  return (
    updateConfig &&
    ((mutate) => {
      updateConfig((draft) => {
        draft.scene = mutate(draft.scene);
      });
    })
  );
}

/** Applies one scene edit; does nothing when the panel is read-only. */
export function patchScene(
  updateConfig: UpdateConfig | undefined,
  mutate: (scene: SceneConfig) => SceneConfig,
): void {
  sceneEditor(updateConfig)?.(mutate);
}
