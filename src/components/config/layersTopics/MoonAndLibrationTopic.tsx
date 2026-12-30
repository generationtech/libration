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
  applySublunarMarkerAppearanceToScene,
  sublunarMarkerAppearanceFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import {
  LIBRATION_MOTION_SCALE_IDS,
  LIBRATION_ORIENTATION_IDS,
  LIBRATION_STYLE_IDS,
  LIBRATION_THICKNESS_IDS,
  SUBLUNAR_MARKER_SIZE_IDS,
  type LibrationMotionScaleId,
  type LibrationOrientationId,
  type LibrationIndicatorStyleId,
  type LibrationThicknessId,
  type SublunarMarkerAppearance,
  type SublunarMarkerSizeId,
} from "../../../core/sublunarMarkerAppearance";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const SIZE_LABEL_OVERRIDES: Partial<Record<SublunarMarkerSizeId, string>> = {
  normal: "Current",
  extraLarge: "Extra large",
};
const SIZE_OPTIONS = capitalizedOptions(SUBLUNAR_MARKER_SIZE_IDS).map((o) => ({
  ...o,
  label: SIZE_LABEL_OVERRIDES[o.value] ?? o.label,
}));
const ORIENTATION_LABELS: Record<LibrationOrientationId, string> = {
  map: "Map-oriented",
  observer: "Observer-oriented",
};
const ORIENTATION_OPTIONS = LIBRATION_ORIENTATION_IDS.map((id) => ({
  value: id,
  label: ORIENTATION_LABELS[id],
}));
const STYLE_OPTIONS = capitalizedOptions(LIBRATION_STYLE_IDS);
const THICKNESS_OPTIONS = capitalizedOptions(LIBRATION_THICKNESS_IDS);
const MOTION_SCALE_OPTIONS = capitalizedOptions(LIBRATION_MOTION_SCALE_IDS);

export function MoonAndLibrationTopic(props: {
  scene: SceneConfig;
  edit?: EditScene;
  /** Whether the Chrome reference city resolves to a location. */
  referenceCityAvailable: boolean;
}): ReactElement {
  const { scene, edit, referenceCityAvailable } = props;
  const moon = sublunarMarkerAppearanceFromScene(scene);
  const observerOriented = moon.librationOrientation === "observer";
  const observerCityMissing =
    observerOriented && moon.librationUseReferenceCity && !referenceCityAvailable;
  const editMoon =
    edit &&
    ((patch: Partial<SublunarMarkerAppearance>) =>
      edit((s) => applySublunarMarkerAppearanceToScene(s, patch)));
  return (
    <>
      <ConfigSelectRow<SublunarMarkerSizeId>
        label="Moon size"
        title="How large the Moon is drawn."
        value={moon.size}
        options={SIZE_OPTIONS}
        onChange={editMoon && ((size) => editMoon({ size }))}
      />
      <ConfigCheckboxRow
        label="Moon libration"
        title="Show the libration mark on the Moon."
        checked={moon.librationEnabled}
        onChange={editMoon && ((librationEnabled) => editMoon({ librationEnabled }))}
      />
      <ConfigSelectRow<LibrationIndicatorStyleId>
        label="Libration style"
        title="Draw the mark as a ring or a crosshair."
        value={moon.librationStyle}
        options={STYLE_OPTIONS}
        onChange={editMoon && ((librationStyle) => editMoon({ librationStyle }))}
      />
      <ConfigSelectRow<LibrationOrientationId>
        label="Libration orientation"
        title={
          observerCityMissing
            ? "No reference city is set, so the mark is map-oriented for now."
            : "Map-oriented keeps north up. Observer-oriented turns the mark as seen from the reference city."
        }
        value={moon.librationOrientation}
        options={ORIENTATION_OPTIONS}
        onChange={editMoon && ((librationOrientation) => editMoon({ librationOrientation }))}
      />
      <ConfigCheckboxRow
        label="Use reference city"
        title="When Observer-oriented, turn the mark as seen from the reference city. Otherwise it is map-oriented."
        checked={moon.librationUseReferenceCity}
        disabled={!observerOriented}
        onChange={editMoon && ((librationUseReferenceCity) => editMoon({ librationUseReferenceCity }))}
      />
      <ConfigColorRow
        label="Libration color"
        title="Stroke color of the libration ring or crosshair."
        value={moon.librationColor}
        onChange={editMoon && ((librationColor) => editMoon({ librationColor }))}
      />
      <ConfigSelectRow<LibrationThicknessId>
        label="Libration thickness"
        title="Stroke weight of the libration mark."
        value={moon.librationThickness}
        options={THICKNESS_OPTIONS}
        onChange={editMoon && ((librationThickness) => editMoon({ librationThickness }))}
      />
      <ConfigSelectRow<LibrationMotionScaleId>
        label="Libration motion scale"
        title="How far the mark moves. The reported degrees do not change."
        value={moon.librationMotionScale}
        options={MOTION_SCALE_OPTIONS}
        onChange={editMoon && ((librationMotionScale) => editMoon({ librationMotionScale }))}
      />
    </>
  );
}
