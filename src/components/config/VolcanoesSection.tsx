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
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  applyVolcanoesPresentationToScene,
  volcanoesPresentationFromScene,
} from "../../config/v2/sceneConfig";
import type { VolcanoesPresentation } from "../../core/volcanoesPresentation";
import { volcanoStatusCopy, type VolcanoStatus } from "../../lifecycle/volcanoStatus";
import { ConfigCheckboxRow, ConfigColorRow } from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

export function VolcanoesSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  volcanoStatus?: VolcanoStatus | null;
}): ReactElement {
  const { config, updateConfig, volcanoStatus } = props;
  const { color, showLabels, showResting } = volcanoesPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: Partial<VolcanoesPresentation>): void =>
      patchScene(updateConfig, (base) => applyVolcanoesPresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Volcanoes</h3>
      <ConfigColorRow
        label="Volcano color"
        value={color}
        onChange={apply && ((next) => apply({ color: next }))}
      />
      <ConfigCheckboxRow
        label="Volcano names"
        checked={showLabels}
        onChange={apply && ((next) => apply({ showLabels: next }))}
      />
      <ConfigCheckboxRow
        label="Resting volcanoes"
        checked={showResting}
        onChange={apply && ((next) => apply({ showResting: next }))}
      />
      {showResting ? (
        <p className="config-section__hint">
          Small marks for all others known or thought to have erupted in the last 12,000 years, from
          NOAA’s list. Click one for its form, height, and last eruption.
        </p>
      ) : null}
      <p className="config-section__hint" data-testid="volcano-topic-status">
        {volcanoStatus
          ? volcanoStatusCopy(volcanoStatus)
          : "Turn on Volcanoes under Show or hide to see which are erupting, from NASA’s list."}
      </p>
    </>
  );
}
