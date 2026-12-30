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
  applyClimateBandsPresentationToScene,
  applyCountryBordersPresentationToScene,
  applyOceanCurrentsPresentationToScene,
  applyTectonicPlatesPresentationToScene,
  climateBandsPresentationFromScene,
  countryBordersPresentationFromScene,
  oceanCurrentsPresentationFromScene,
  tectonicPlatesPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const THICKNESS_OPTIONS = capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS);

export function EarthTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const bands = climateBandsPresentationFromScene(scene);
  const currents = oceanCurrentsPresentationFromScene(scene);
  const plates = tectonicPlatesPresentationFromScene(scene);
  const borders = countryBordersPresentationFromScene(scene);
  return (
    <>
      <ConfigColorRow
        label="Tropics color"
        value={bands.tropicalColor}
        onChange={
          edit &&
          ((tropicalColor) => edit((s) => applyClimateBandsPresentationToScene(s, { tropicalColor })))
        }
      />
      <ConfigColorRow
        label="Polar circles color"
        value={bands.polarColor}
        onChange={
          edit && ((polarColor) => edit((s) => applyClimateBandsPresentationToScene(s, { polarColor })))
        }
      />
      <ConfigSelectRow
        label="Climate band line thickness"
        value={bands.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyClimateBandsPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Tint climate bands"
        checked={bands.showTint}
        onChange={
          edit && ((showTint) => edit((s) => applyClimateBandsPresentationToScene(s, { showTint })))
        }
      />
      <ConfigCheckboxRow
        label="Name climate bands"
        checked={bands.showNames}
        onChange={
          edit && ((showNames) => edit((s) => applyClimateBandsPresentationToScene(s, { showNames })))
        }
      />
      <ConfigColorRow
        label="Warm currents color"
        title="Where the water is warmer than the sea usually is at that latitude."
        value={currents.warmColor}
        onChange={
          edit &&
          ((warmColor) => edit((s) => applyOceanCurrentsPresentationToScene(s, { warmColor })))
        }
      />
      <ConfigColorRow
        label="Cold currents color"
        title="Where the water is colder than the sea usually is at that latitude."
        value={currents.coldColor}
        onChange={
          edit &&
          ((coldColor) => edit((s) => applyOceanCurrentsPresentationToScene(s, { coldColor })))
        }
      />
      <ConfigSelectRow
        label="Current thickness"
        value={currents.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyOceanCurrentsPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Name currents"
        checked={currents.showNames}
        onChange={
          edit && ((showNames) => edit((s) => applyOceanCurrentsPresentationToScene(s, { showNames })))
        }
      />
      <ConfigColorRow
        label="Plates parting color"
        title="Ridges at sea and rifts on land, where new ground is made."
        value={plates.partingColor}
        onChange={
          edit &&
          ((partingColor) => edit((s) => applyTectonicPlatesPresentationToScene(s, { partingColor })))
        }
      />
      <ConfigColorRow
        label="Plates meeting color"
        title="Where plates meet. Teeth point from the one that goes under to the one that stays up."
        value={plates.meetingColor}
        onChange={
          edit &&
          ((meetingColor) => edit((s) => applyTectonicPlatesPresentationToScene(s, { meetingColor })))
        }
      />
      <ConfigSelectRow
        label="Plate boundary thickness"
        value={plates.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyTectonicPlatesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Name plates"
        checked={plates.showNames}
        onChange={
          edit && ((showNames) => edit((s) => applyTectonicPlatesPresentationToScene(s, { showNames })))
        }
      />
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
