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
  applyCountryBordersPresentationToScene,
  countryBordersPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import { ConfigColorRow, ConfigSelectRow, capitalizedOptions } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const THICKNESS_OPTIONS = capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS);

export function EarthTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const borders = countryBordersPresentationFromScene(scene);
  return (
    <>
      <ConfigColorRow
        label="Border color"
        title="Borders are as Natural Earth draws them: who holds the land, not who claims it."
        value={borders.strokeColor}
        onChange={
          edit &&
          ((strokeColor) => edit((s) => applyCountryBordersPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Border thickness"
        value={borders.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyCountryBordersPresentationToScene(s, { strokeThickness })))
        }
      />
    </>
  );
}
