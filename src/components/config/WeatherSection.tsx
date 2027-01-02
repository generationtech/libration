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
  applyLightningPresentationToScene,
  isSceneLayerEnabled,
  lightningPresentationFromScene,
} from "../../config/v2/sceneConfig";
import {
  cloudsConfigStatusHintCopy,
  cloudsComponentObservationLines,
  type CloudsConfigStatusHint,
  type CloudsProvenance,
} from "../../lifecycle/cloudProvenance";
import { auroraStatusCopy, type AuroraStatus } from "../../lifecycle/auroraStatus";
import { lightningStatusCopy, type LightningStatus } from "../../lifecycle/lightningStatus";
import { precipitationStatusCopy, type PrecipitationStatus } from "../../lifecycle/precipitationStatus";
import {
  trueColorCloudsStatusCopy,
  type TrueColorCloudsStatus,
} from "../../lifecycle/trueColorCloudsStatus";
import { weatherStatusCopy, type WeatherStatuses } from "../../lifecycle/weatherStatus";
import { AirPressurePart } from "./AirPressurePart";
import { AirTemperatureKey } from "./AirTemperatureKey";
import { ConfigColorRow } from "./ConfigFieldRows";
import { LayerOpacityRow } from "./LayerOpacityRow";
import type { AirQualityStatus } from "../../lifecycle/airQualityStatus";
import { AirQualityPart } from "./AirQualityPart";
import { PrecipitationKey } from "./PrecipitationKey";
import { patchScene, type UpdateConfig } from "./sceneEdit";
import { FlowPart } from "./FlowPart";

export function WeatherSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  cloudsConfigStatusHint?: CloudsConfigStatusHint | null;
  cloudsProvenance?: CloudsProvenance | null;
  productTimeLiveEnough?: boolean;
  auroraStatus?: AuroraStatus | null;
  precipitationStatus?: PrecipitationStatus | null;
  lightningStatus?: LightningStatus | null;
  airQualityStatus?: AirQualityStatus | null;
  trueColorCloudsStatus?: TrueColorCloudsStatus | null;
  weatherStatuses?: WeatherStatuses;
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
    lightningStatus,
    airQualityStatus,
    trueColorCloudsStatus,
    weatherStatuses,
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
      <h3 className="config-section__title config-section__title--sub">Clouds in true colors</h3>
      <LayerOpacityRow
        layerId="trueColorClouds"
        label="Clouds in true colors opacity"
        title="How solid the picture from space looks."
        config={config}
        updateConfig={updateConfig}
      />
      <p className="config-section__hint" data-testid="trueColorClouds-topic-status">
        {trueColorCloudsStatus
          ? trueColorCloudsStatusCopy(trueColorCloudsStatus)
          : "Turn on Clouds in true colors under Show or hide to load the newest pictures."}
      </p>
      <p className="config-section__hint">
        What five weather satellites see, every ten to fifteen minutes. By day it covers the map with
        land, sea, and clouds as the eye would see them, so it is best without other maps in color. At
        night it shows only the clouds, the colder the brighter. Near the poles, and for times more
        than three months back, each place is as a satellite saw it once that day, by daylight. Such
        pictures reach back to 2000. Imagery from NOAA and NASA, through NASA GIBS. Contains modified
        EUMETSAT Meteosat data. Edited from images of the Japan Meteorological Agency.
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
      <h3 className="config-section__title config-section__title--sub">Lightning</h3>
      <LayerOpacityRow
        layerId="lightning"
        label="Lightning opacity"
        title="How solid lightning looks."
        config={config}
        updateConfig={updateConfig}
      />
      <ConfigColorRow
        label="Lightning color"
        value={lightningPresentationFromScene(config.scene).color}
        onChange={
          updateConfig &&
          ((color) =>
            patchScene(updateConfig, (base) => applyLightningPresentationToScene(base, { color })))
        }
      />
      <p className="config-section__hint" data-testid="lightning-topic-status">
        {lightningStatus
          ? lightningStatusCopy(lightningStatus)
          : "Turn on Lightning under Show or hide to load the newest."}
      </p>
      <p className="config-section__hint">
        The more lightning there was, the larger the bolt; the older it is, the fainter. Each bolt
        stands for all the lightning near it, and zooming in shows more of them. A satellite sees it
        every five minutes over Europe, Africa, the Middle East, and the Atlantic, back to May 30,
        2025. Receivers on the ground hear it over the Americas, the Pacific, and East Asia, every
        fifteen minutes, and that is kept for about six hours. None is known over India, Thailand,
        Sumatra, the south of Australia, New Zealand, and Chile. Not for safety decisions.
        Contains modified EUMETSAT Meteosat data. Lightning density from NOAA’s Ocean Prediction
        Center, through NOAA nowCOAST.
      </p>
      <h3 className="config-section__title config-section__title--sub">Temperature</h3>
      <LayerOpacityRow
        layerId="airTemperature"
        label="Temperature opacity"
        title="How solid the colors of the temperature look."
        config={config}
        updateConfig={updateConfig}
      />
      <AirTemperatureKey />
      <p className="config-section__hint" data-testid="airTemperature-topic-status">
        {weatherStatuses?.airTemperature
          ? weatherStatusCopy("airTemperature", weatherStatuses.airTemperature)
          : "Turn on Temperature under Show or hide to load the newest forecast."}
      </p>
      <p className="config-section__hint">
        The air two meters above the ground, from 1940 to nine days ahead. From March 2024 on it is
        from forecasts that start every six hours, before that from ERA5, which works out the weather
        of the past from all that was measured. Click the map to read it there. It covers the sea too,
        so it is best without Sea temperature. Night darkens its colors; turn off Solar shading to see
        them all. Contains modified ECMWF open data and modified Copernicus Climate Change Service
        information (ERA5), both CC BY 4.0.
      </p>
      <AirPressurePart
        config={config}
        updateConfig={updateConfig}
        status={weatherStatuses?.airPressure}
      />
      {(["wind", "jetStream"] as const).map((kind) => (
        <FlowPart
          key={kind}
          kind={kind}
          config={config}
          updateConfig={updateConfig}
          statuses={weatherStatuses}
        />
      ))}
      <AirQualityPart config={config} updateConfig={updateConfig} status={airQualityStatus} />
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
