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
  airQualityPresentationFromScene,
  applyAirQualityPresentationToScene,
} from "../../config/v2/sceneConfig";
import { AIR_QUALITY_CLASSES, type AirQualityScale } from "../../core/airQuality";
import type { AirQualityPresentation } from "../../core/airQualityPresentation";
import { airQualityStatusCopy, type AirQualityStatus } from "../../lifecycle/airQualityStatus";
import { ConfigCheckboxRow, ConfigSelectRow } from "./ConfigFieldRows";
import { ExternalLink } from "./ExternalLink";
import { patchScene, type UpdateConfig } from "./sceneEdit";

const SCALES: readonly { value: AirQualityScale; label: string }[] = [
  { value: "us", label: "United States, 0 to 500" },
  { value: "european", label: "Europe, 0 to 100 and over" },
];

export function AirQualityPart(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  status?: AirQualityStatus | null;
}): ReactElement {
  const { config, updateConfig, status } = props;
  const { scale, badOnly, showCause } = airQualityPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: Partial<AirQualityPresentation>): void =>
      patchScene(updateConfig, (base) => applyAirQualityPresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Air quality</h3>
      <ConfigSelectRow<AirQualityScale>
        label="Air quality index"
        value={scale}
        options={SCALES}
        onChange={apply && ((next) => apply({ scale: next }))}
      />
      <ConfigCheckboxRow
        label="Bad air only"
        title="Shows only the places where the air is unhealthy for some people at least."
        checked={badOnly}
        onChange={apply && ((next) => apply({ badOnly: next }))}
      />
      <ConfigCheckboxRow
        label="What makes the air bad"
        title="Writes the pollutant that is worst beside the number."
        checked={showCause}
        onChange={apply && ((next) => apply({ showCause: next }))}
      />
      <ul className="config-class-key" aria-label="Color key of air quality">
        {AIR_QUALITY_CLASSES[scale].map(({ name, color, upTo }, i, all) => (
          <li key={name}>
            <span className="config-class-key__swatch" style={{ backgroundColor: color }} />
            {`${name[0]!.toUpperCase()}${name.slice(1)}, ${
              Number.isFinite(upTo) ? `up to ${upTo}` : `over ${all[i - 1]!.upTo}`
            }`}
          </li>
        ))}
      </ul>
      <p className="config-section__hint" data-testid="airQuality-topic-status">
        {status
          ? airQualityStatusCopy(status)
          : "Turn on Air quality under Show or hide to load it for great cities and your pins."}
      </p>
      <p className="config-section__hint">
        The higher the number, the dirtier the air. It is that of the worst of several pollutants;
        click a place to read which. The numbers are computed by models for the area around a place,
        every three hours, not measured there, and are no health warning. Zooming in shows more
        cities. To get them, the places of the pins that are on, to a tenth of a degree, are sent to
        Open-Meteo. Air quality by{" "}
        <ExternalLink href="https://open-meteo.com/">Open-Meteo</ExternalLink>
        , rounded, from the Copernicus Atmosphere Monitoring Service (CAMS),{" "}
        <ExternalLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</ExternalLink>
        .
      </p>
    </>
  );
}
