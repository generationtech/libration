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

import type { ReactElement } from "react";
import {
  DEFAULT_BASE_MAP_PRESENTATION,
  applyBaseMapPresentationToScene,
  applyBaseMapSelectionToScene,
  getBaseMapPresentationForMapId,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { BaseMapStyleControl } from "../BaseMapStyleControl";
import type { EditScene } from "../sceneEdit";

export function MapTopic(props: {
  scene: SceneConfig;
  edit?: EditScene;
  productInstantMs?: number;
}): ReactElement {
  const { scene, edit, productInstantMs } = props;
  return (
    <BaseMapStyleControl
      baseMapId={scene.baseMap.id}
      presentation={getBaseMapPresentationForMapId(
        scene.baseMap.id,
        scene.baseMap.presentationByMapId,
        scene.baseMap.presentation ?? { ...DEFAULT_BASE_MAP_PRESENTATION },
      )}
      productInstantMs={productInstantMs}
      mutable={edit !== undefined}
      onSelectId={edit && ((id) => edit((s) => applyBaseMapSelectionToScene(s, id)))}
      onPresentationChange={
        edit && ((next) => edit((s) => applyBaseMapPresentationToScene(s, next)))
      }
    />
  );
}
