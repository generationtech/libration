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
  applyCivilDatesPresentationToScene,
  applySolarMeridiansPresentationToScene,
  applyTimeZonesPresentationToScene,
  civilDatesPresentationFromScene,
  solarMeridiansPresentationFromScene,
  timeZonesPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import type { TimeZoneLabelId } from "../../../core/timeZonesPresentation";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const THICKNESS_OPTIONS = capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS);
const ZONE_LABEL_OPTIONS: readonly { value: TimeZoneLabelId; label: string }[] = [
  { value: "offset", label: "Offset from UTC" },
  { value: "time", label: "Local time" },
  { value: "none", label: "None" },
];

export function TimeTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const zones = timeZonesPresentationFromScene(scene);
  const solar = solarMeridiansPresentationFromScene(scene);
  const dates = civilDatesPresentationFromScene(scene);
  return (
    <>
      <ConfigSelectRow
        label="Time zone labels"
        title="What is written in each zone."
        value={zones.labels}
        options={ZONE_LABEL_OPTIONS}
        onChange={edit && ((labels) => edit((s) => applyTimeZonesPresentationToScene(s, { labels })))}
      />
      <ConfigColorRow
        label="Time zone color"
        title="Color of the lines where clocks change, and of their labels."
        value={zones.strokeColor}
        onChange={
          edit && ((strokeColor) => edit((s) => applyTimeZonesPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Time zone thickness"
        title="Stroke weight of the lines where clocks change."
        value={zones.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyTimeZonesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Show date names"
        title="The day on each side of the date line and of midnight."
        checked={dates.showNames}
        onChange={
          edit && ((showNames) => edit((s) => applyCivilDatesPresentationToScene(s, { showNames })))
        }
      />
      <ConfigCheckboxRow
        label="Tint every other date"
        title="Colors the places where it is one date, and not those where it is the date before or after."
        checked={dates.showTint}
        onChange={
          edit && ((showTint) => edit((s) => applyCivilDatesPresentationToScene(s, { showTint })))
        }
      />
      <ConfigColorRow
        label="Date color"
        title="Color of the date line, of midnight, and of the tint."
        value={dates.strokeColor}
        onChange={
          edit && ((strokeColor) => edit((s) => applyCivilDatesPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Date line thickness"
        title="Stroke weight of the date line. Midnight is thinner."
        value={dates.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyCivilDatesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Name solar noon and midnight"
        checked={solar.showNames}
        onChange={
          edit &&
          ((showNames) => edit((s) => applySolarMeridiansPresentationToScene(s, { showNames })))
        }
      />
      <ConfigColorRow
        label="Solar noon color"
        title="Color of solar noon and, fainter, of solar midnight."
        value={solar.strokeColor}
        onChange={
          edit &&
          ((strokeColor) => edit((s) => applySolarMeridiansPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Solar noon thickness"
        title="Stroke weight of solar noon and solar midnight."
        value={solar.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applySolarMeridiansPresentationToScene(s, { strokeThickness })))
        }
      />
    </>
  );
}
