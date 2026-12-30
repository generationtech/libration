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
  applyTimeZonesPresentationToScene,
  timeZonesPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import type { TimeZoneLabelId } from "../../../core/timeZonesPresentation";
import { ConfigColorRow, ConfigSelectRow, capitalizedOptions } from "../ConfigFieldRows";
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
    </>
  );
}
