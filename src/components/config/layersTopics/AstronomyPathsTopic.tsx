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
  LUNAR_GROUND_TRACK_EXTENT_HOURS,
  applyLunarGroundTrackColorToScene,
  applyLunarGroundTrackExtentToScene,
  applyLunarHorizonPresentationToScene,
  applyLunarLocusPresentationToScene,
  applySolarAnalemmaStrokeToScene,
  lunarGroundTrackColorsFromScene,
  lunarGroundTrackExtentsFromScene,
  lunarHorizonPresentationFromScene,
  lunarLocusPresentationFromScene,
  solarAnalemmaStrokeFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import { ConfigCheckboxRow, ConfigColorRow, ConfigSelectRow, capitalizedOptions } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const EXTENT_OPTIONS = LUNAR_GROUND_TRACK_EXTENT_HOURS.map((h) => ({
  value: String(h),
  label: `${h} h`,
}));
const THICKNESS_OPTIONS = capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS);

export function AstronomyPathsTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const extents = lunarGroundTrackExtentsFromScene(scene);
  const colors = lunarGroundTrackColorsFromScene(scene);
  const locus = lunarLocusPresentationFromScene(scene);
  const horizon = lunarHorizonPresentationFromScene(scene);
  const analemma = solarAnalemmaStrokeFromScene(scene);
  return (
    <>
      <ConfigSelectRow
        label="Lunar ground track past"
        ariaLabel="Lunar ground track past extent"
        title="How far before the time shown to draw the track."
        value={String(extents.pastHours)}
        options={EXTENT_OPTIONS}
        onChange={
          edit &&
          ((h) => edit((s) => applyLunarGroundTrackExtentToScene(s, "pastHours", Number(h))))
        }
      />
      <ConfigSelectRow
        label="Lunar ground track future"
        ariaLabel="Lunar ground track future extent"
        title="How far after the time shown to draw the track."
        value={String(extents.futureHours)}
        options={EXTENT_OPTIONS}
        onChange={
          edit &&
          ((h) => edit((s) => applyLunarGroundTrackExtentToScene(s, "futureHours", Number(h))))
        }
      />
      <ConfigColorRow
        label="Lunar ground track past color"
        title="Color of the track before the time shown."
        value={colors.pastColor}
        onChange={
          edit && ((color) => edit((s) => applyLunarGroundTrackColorToScene(s, "pastColor", color)))
        }
      />
      <ConfigColorRow
        label="Lunar ground track future color"
        title="Color of the track after the time shown."
        value={colors.futureColor}
        onChange={
          edit && ((color) => edit((s) => applyLunarGroundTrackColorToScene(s, "futureColor", color)))
        }
      />
      <ConfigColorRow
        label="Lunar locus color"
        title="Stroke color of the Lunar locus. Independent of the Solar analemma."
        value={locus.strokeColor}
        onChange={
          edit && ((strokeColor) => edit((s) => applyLunarLocusPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Lunar locus thickness"
        title="Stroke weight of the Lunar locus. Independent of the Solar analemma."
        value={locus.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) => edit((s) => applyLunarLocusPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Lunar locus nodes"
        title="Marks where the Moon next crosses the plane of the Earth's orbit. Eclipses happen near these points."
        checked={locus.nodesVisible}
        onChange={
          edit &&
          ((nodesVisible) =>
            edit((s) => applyLunarLocusPresentationToScene(s, { nodesVisible })))
        }
      />
      <ConfigColorRow
        label="Lunar horizon color"
        title="Color of the line where the Moon is on the horizon, and of the moonlit area."
        value={horizon.strokeColor}
        onChange={
          edit &&
          ((strokeColor) => edit((s) => applyLunarHorizonPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Lunar horizon thickness"
        title="Stroke weight of the Lunar horizon."
        value={horizon.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyLunarHorizonPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Lunar horizon moonlit area"
        title="Tints where the Moon is up and the sky is dark enough for moonlight."
        checked={horizon.moonlitAreaVisible}
        onChange={
          edit &&
          ((moonlitAreaVisible) =>
            edit((s) => applyLunarHorizonPresentationToScene(s, { moonlitAreaVisible })))
        }
      />
      <ConfigColorRow
        label="Solar analemma color"
        title="Stroke color of the Solar analemma. Independent of the Lunar locus."
        value={analemma.strokeColor}
        onChange={
          edit && ((strokeColor) => edit((s) => applySolarAnalemmaStrokeToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Solar analemma thickness"
        title="Stroke weight of the Solar analemma. Independent of the Lunar locus."
        value={analemma.strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={
          edit &&
          ((strokeThickness) => edit((s) => applySolarAnalemmaStrokeToScene(s, { strokeThickness })))
        }
      />
    </>
  );
}
