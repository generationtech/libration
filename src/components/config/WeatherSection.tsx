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

import { archiveStatusCopy, type ArchiveStatuses } from "../../app/archiveStatus";
import type { ReactElement } from "react";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  applyLayerOpacityToScene,
  DEFAULT_AURORA_LAYER_OPACITY,
  DEFAULT_CLOUDS_LAYER_OPACITY,
  DEFAULT_PRECIPITATION_LAYER_OPACITY,
  isSceneLayerEnabled,
  layerOpacityFromScene,
  type AdjustableOpacityLayerId,
} from "../../config/v2/sceneConfig";
import {
  cloudsConfigStatusHintCopy,
  cloudsComponentObservationLines,
  type CloudsConfigStatusHint,
  type CloudsProvenance,
} from "../../lifecycle/cloudProvenance";
import { auroraStatusCopy, type AuroraStatus } from "../../lifecycle/auroraStatus";
import { precipitationStatusCopy, type PrecipitationStatus } from "../../lifecycle/precipitationStatus";
import { ConfigControlRow } from "./ConfigControlRow";
import { PrecipitationKey } from "./PrecipitationKey";
import { patchScene, type UpdateConfig } from "./sceneEdit";

export function WeatherSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  cloudsConfigStatusHint?: CloudsConfigStatusHint | null;
  cloudsProvenance?: CloudsProvenance | null;
  productTimeLiveEnough?: boolean;
  auroraStatus?: AuroraStatus | null;
  precipitationStatus?: PrecipitationStatus | null;
  archiveStatuses?: ArchiveStatuses;
}): ReactElement {
  const {
    config,
    updateConfig,
    cloudsConfigStatusHint,
    cloudsProvenance,
    productTimeLiveEnough,
    auroraStatus,
    precipitationStatus,
    archiveStatuses,
  } = props;
  const pastStatus = archiveStatuses?.clouds ?? null;

  const statusText =
    cloudsConfigStatusHint !== undefined && cloudsConfigStatusHint !== null
      ? cloudsConfigStatusHintCopy(cloudsConfigStatusHint, cloudsProvenance ?? null)
      : null;
  const componentLines =
    cloudsProvenance != null ? cloudsComponentObservationLines(cloudsProvenance) : [];

  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Clouds</h3>
      <LayerOpacityRow
        layerId="globalCloudsIr"
        label="Cloud opacity"
        title="How solid the clouds look."
        config={config}
        updateConfig={updateConfig}
      />
      <h3 className="config-section__title config-section__title--sub">Status</h3>
      {statusText !== null ? (
        <p className="config-section__hint" data-testid="clouds-topic-status">
          {statusText}
        </p>
      ) : isSceneLayerEnabled(config.scene, "globalCloudsIr") && productTimeLiveEnough === false ? (
        <p className="config-section__hint" data-testid="clouds-topic-status">
          {pastStatus
            ? archiveStatusCopy("clouds", pastStatus)
            : "Live data is hidden while another time is shown."}
        </p>
      ) : (
        <p className="config-section__hint" data-testid="clouds-topic-status">
          Turn on Clouds under Show or hide to load the latest satellite images. The poles are not
          covered, and neighboring areas can be from different times.
        </p>
      )}
      {componentLines.length > 1 ? (
        <details data-testid="clouds-observation-components">
          <summary className="config-section__hint">Observation times</summary>
          {componentLines.map((line) => (
            <p key={line} className="config-section__hint">
              {line}
            </p>
          ))}
        </details>
      ) : null}
      <p className="config-section__hint">
        Contains modified EUMETSAT Meteosat FES IR 10.8 µm and Geostationary Ring
        IR 10.8 µm data. NASA GIBS GOES-East, GOES-West, and Himawari Band 13.
      </p>
      <h3 className="config-section__title config-section__title--sub">Rain and snow</h3>
      <LayerOpacityRow
        layerId="precipitation"
        label="Rain and snow opacity"
        title="How solid rain and snow look."
        config={config}
        updateConfig={updateConfig}
      />
      <PrecipitationKey />
      <p className="config-section__hint" data-testid="precipitation-topic-status">
        {precipitationStatus
          ? precipitationStatusCopy(precipitationStatus)
          : "Turn on Rain and snow under Show or hide to load the newest image."}
      </p>
      <p className="config-section__hint">
        Measured by satellites every half hour, and ready about five to eight hours later. Past times
        reach back to 1998. Little is known near the poles. Data from NASA GPM IMERG, through NASA GIBS.
      </p>
      <h3 className="config-section__title config-section__title--sub">Aurora</h3>
      <LayerOpacityRow
        layerId="aurora"
        label="Aurora brightness"
        title="How bright the aurora looks."
        config={config}
        updateConfig={updateConfig}
      />
      <p className="config-section__hint" data-testid="aurora-topic-status">
        {auroraStatus
          ? auroraStatusCopy(auroraStatus)
          : isSceneLayerEnabled(config.scene, "aurora") && productTimeLiveEnough === false
            ? "The forecast is for the next hour only, so none is shown at another time."
            : "Turn on Aurora under Show or hide to load the latest forecast."}
      </p>
      <p className="config-section__hint">
        The brighter the glow, the likelier an aurora is overhead. It is left out where the sky is
        not dark. Forecast from the NOAA Space Weather Prediction Center.
      </p>
    </>
  );
}

const DEFAULT_OPACITIES: Readonly<Record<AdjustableOpacityLayerId, number>> = {
  globalCloudsIr: DEFAULT_CLOUDS_LAYER_OPACITY,
  precipitation: DEFAULT_PRECIPITATION_LAYER_OPACITY,
  aurora: DEFAULT_AURORA_LAYER_OPACITY,
};

function LayerOpacityRow({
  layerId,
  label,
  title,
  config,
  updateConfig,
}: {
  layerId: AdjustableOpacityLayerId;
  label: string;
  title: string;
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
}): ReactElement {
  const opacity = layerOpacityFromScene(config.scene, layerId);
  const set =
    updateConfig &&
    ((next: number) =>
      patchScene(updateConfig, (base) => applyLayerOpacityToScene(base, layerId, next)));
  return (
    <ConfigControlRow label={label}>
      <div className="config-slider">
        <div className="config-slider__line">
          <input
            type="range"
            className="config-input"
            min={0}
            max={1}
            step={0.05}
            disabled={!set}
            aria-label={label}
            title={title}
            value={opacity}
            onChange={set && ((e) => set(Number(e.currentTarget.value)))}
          />
          <span className="config-unit">{opacity.toFixed(2)}</span>
        </div>
        <button
          type="button"
          className="config-input"
          disabled={!set}
          title={`Return ${label.toLowerCase()} to its default.`}
          onClick={set && (() => set(DEFAULT_OPACITIES[layerId]))}
        >
          Reset {label.toLowerCase()}
        </button>
      </div>
    </ConfigControlRow>
  );
}
