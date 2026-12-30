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
  applyCityLabelsPresentationToScene,
  cityLabelsPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import {
  CITY_LABELS_DENSITY_IDS,
  CITY_LABELS_SIZE_IDS,
} from "../../../core/cityLabelsPresentation";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

export function PlacesTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const cities = cityLabelsPresentationFromScene(scene);
  return (
    <>
      <ConfigColorRow
        label="City label color"
        value={cities.color}
        onChange={edit && ((color) => edit((s) => applyCityLabelsPresentationToScene(s, { color })))}
      />
      <ConfigSelectRow
        label="City label size"
        value={cities.size}
        options={capitalizedOptions(CITY_LABELS_SIZE_IDS)}
        onChange={edit && ((size) => edit((s) => applyCityLabelsPresentationToScene(s, { size })))}
      />
      <ConfigSelectRow
        label="How many cities"
        value={cities.density}
        options={capitalizedOptions(CITY_LABELS_DENSITY_IDS)}
        onChange={
          edit && ((density) => edit((s) => applyCityLabelsPresentationToScene(s, { density })))
        }
      />
      <ConfigCheckboxRow
        label="Capitals only"
        checked={cities.capitalsOnly}
        onChange={
          edit &&
          ((capitalsOnly) => edit((s) => applyCityLabelsPresentationToScene(s, { capitalsOnly })))
        }
      />
    </>
  );
}
