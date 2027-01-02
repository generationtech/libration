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
  applyDayLengthPresentationToScene,
  applySeasonLinesPresentationToScene,
  applyTidalPullPresentationToScene,
  applyTwilightLinesPresentationToScene,
  dayLengthPresentationFromScene,
  seasonLinesPresentationFromScene,
  tidalPullPresentationFromScene,
  twilightLinesPresentationFromScene,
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

export function DaylightTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const twilight = twilightLinesPresentationFromScene(scene);
  const seasons = seasonLinesPresentationFromScene(scene);
  const days = dayLengthPresentationFromScene(scene);
  const tide = tidalPullPresentationFromScene(scene);
  return (
    <>
      <ConfigColorRow
        label="Twilight line color"
        value={twilight.strokeColor}
        onChange={edit && ((strokeColor) => edit((s) => applyTwilightLinesPresentationToScene(s, { strokeColor })))}
      />
      <ConfigSelectRow
        label="Twilight line thickness"
        value={twilight.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit && ((strokeThickness) => edit((s) => applyTwilightLinesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Twilight line names"
        checked={twilight.showNames}
        onChange={edit && ((showNames) => edit((s) => applyTwilightLinesPresentationToScene(s, { showNames })))}
      />
      <ConfigCheckboxRow
        label="Tint the gray line"
        title="Where the Sun is just below the horizon. Far shortwave is often at its best there."
        checked={twilight.showTint}
        onChange={edit && ((showTint) => edit((s) => applyTwilightLinesPresentationToScene(s, { showTint })))}
      />
      <ConfigColorRow
        label="June solstice color"
        value={seasons.juneColor}
        onChange={edit && ((juneColor) => edit((s) => applySeasonLinesPresentationToScene(s, { juneColor })))}
      />
      <ConfigColorRow
        label="December solstice color"
        value={seasons.decemberColor}
        onChange={edit && ((decemberColor) => edit((s) => applySeasonLinesPresentationToScene(s, { decemberColor })))}
      />
      <ConfigSelectRow
        label="Solstice line thickness"
        value={seasons.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit && ((strokeThickness) => edit((s) => applySeasonLinesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Solstice and equinox names"
        checked={seasons.showNames}
        onChange={edit && ((showNames) => edit((s) => applySeasonLinesPresentationToScene(s, { showNames })))}
      />
      <ConfigColorRow
        label="Long day color"
        value={days.longColor}
        onChange={edit && ((longColor) => edit((s) => applyDayLengthPresentationToScene(s, { longColor })))}
      />
      <ConfigColorRow
        label="Short day color"
        value={days.shortColor}
        onChange={edit && ((shortColor) => edit((s) => applyDayLengthPresentationToScene(s, { shortColor })))}
      />
      <ConfigSelectRow
        label="Length of day thickness"
        value={days.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit && ((strokeThickness) => edit((s) => applyDayLengthPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Hours of daylight"
        title="Written on the lines."
        checked={days.showNames}
        onChange={edit && ((showNames) => edit((s) => applyDayLengthPresentationToScene(s, { showNames })))}
      />
      <ConfigCheckboxRow
        label="Tint long and short days"
        checked={days.showTint}
        onChange={edit && ((showTint) => edit((s) => applyDayLengthPresentationToScene(s, { showTint })))}
      />
      <ConfigColorRow
        label="Tide color"
        value={tide.strokeColor}
        onChange={edit && ((strokeColor) => edit((s) => applyTidalPullPresentationToScene(s, { strokeColor })))}
      />
      <ConfigSelectRow
        label="Tide line thickness"
        value={tide.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit && ((strokeThickness) => edit((s) => applyTidalPullPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Height of the tide"
        title="At its two peaks, and whether the tide is spring or neap."
        checked={tide.showNames}
        onChange={edit && ((showNames) => edit((s) => applyTidalPullPresentationToScene(s, { showNames })))}
      />
      <ConfigCheckboxRow
        label="Tint the tide"
        checked={tide.showTint}
        onChange={edit && ((showTint) => edit((s) => applyTidalPullPresentationToScene(s, { showTint })))}
      />
    </>
  );
}
