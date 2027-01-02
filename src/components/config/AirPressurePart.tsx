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
  airPressurePresentationFromScene,
  applyAirPressurePresentationToScene,
} from "../../config/v2/sceneConfig";
import type { AirPressurePresentation } from "../../core/airPressurePresentation";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../core/astronomyOverlayStrokeAppearance";
import { weatherStatusCopy, type WeatherStatus } from "../../lifecycle/weatherStatus";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

const THICKNESS_OPTIONS = capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS);

/** The part of the Weather settings about air pressure. */
export function AirPressurePart(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  status?: WeatherStatus | null;
}): ReactElement {
  const { config, updateConfig, status } = props;
  const { color, strokeThickness, showCenters, showValues } = airPressurePresentationFromScene(
    config.scene,
  );
  const apply =
    updateConfig &&
    ((patch: { [K in keyof AirPressurePresentation]?: unknown }): void =>
      patchScene(updateConfig, (base) => applyAirPressurePresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Air pressure</h3>
      <ConfigColorRow
        label="Pressure line color"
        value={color}
        onChange={apply && ((next) => apply({ color: next }))}
      />
      <ConfigSelectRow
        label="Pressure line thickness"
        value={strokeThickness}
        options={THICKNESS_OPTIONS}
        onChange={apply && ((next) => apply({ strokeThickness: next }))}
      />
      <ConfigCheckboxRow
        label="Highs and lows"
        title="An H or an L in the middle of each area of high or low pressure, with the pressure there."
        checked={showCenters}
        onChange={apply && ((next) => apply({ showCenters: next }))}
      />
      <ConfigCheckboxRow
        label="Values on the lines"
        checked={showValues}
        onChange={apply && ((next) => apply({ showValues: next }))}
      />
      <p className="config-section__hint" data-testid="airPressure-topic-status">
        {status
          ? weatherStatusCopy("airPressure", status)
          : "Turn on Air pressure under Show or hide to load the newest forecast."}
      </p>
      <p className="config-section__hint">
        Places on the same line have the same pressure at sea level. There is a line for every 4
        hectopascals, and a stronger one for every 20. Where lines are close together the wind is
        strong. Over high ground the numbers are only worked out, not measured. From the same
        sources as Temperature. Contains modified ECMWF open data and modified Copernicus Climate
        Change Service information (ERA5), both CC BY 4.0.
      </p>
    </>
  );
}
