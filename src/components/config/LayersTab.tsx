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

import type { AuroraStatus } from "../../lifecycle/auroraStatus";
import type { PrecipitationStatus } from "../../lifecycle/precipitationStatus";
import type { TrueColorCloudsStatus } from "../../lifecycle/trueColorCloudsStatus";
import type { WeatherStatuses } from "../../lifecycle/weatherStatus";
import type { TropicalStormStatus } from "../../lifecycle/tropicalStormStatus";
import type { SatelliteStatus } from "../../lifecycle/satelliteStatus";
import type { AirQualityStatus } from "../../lifecycle/airQualityStatus";
import type { LightningStatus } from "../../lifecycle/lightningStatus";
import type { WildfireStatus } from "../../lifecycle/wildfireStatus";
import type { FloodStatus } from "../../lifecycle/floodStatus";
import type { VolcanoStatus } from "../../lifecycle/volcanoStatus";
import type { ArchiveStatuses } from "../../app/archiveStatus";
import { useState, type ReactElement } from "react";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { resolveReferenceCityObserverLocation } from "../../core/referenceCityObserver";
import type { CloudsConfigStatusHint, CloudsProvenance } from "../../lifecycle/cloudProvenance";
import type {
  EarthquakeConfigStatusHint,
  EarthquakeProvenance,
} from "../../lifecycle/earthquakeProvenance";
import type { IssConfigStatusHint } from "../../lifecycle/issTrackProvenance";
import { ConfigStickyTopicNav } from "./ConfigStickyTopicNav";
import { EarthquakesSection } from "./EarthquakesSection";
import { EclipseSystemSection } from "./EclipseSystemSection";
import { IssPresentationSection } from "./IssPresentationSection";
import { LayersTopicSelector } from "./LayersTopicSelector";
import { MilkyWaySection } from "./MilkyWaySection";
import { PlanetaryObjectsSection } from "./PlanetaryObjectsSection";
import { TropicalStormsSection } from "./TropicalStormsSection";
import { SatellitesSection } from "./SatellitesSection";
import { WildfiresSection } from "./WildfiresSection";
import { FloodsSection } from "./FloodsSection";
import { VolcanoesSection } from "./VolcanoesSection";
import { LandRiskSection } from "./LandRiskSection";
import { SeaSection } from "./SeaSection";
import { WeatherSection } from "./WeatherSection";
import type { ColorMapStatuses } from "../../lifecycle/colorMapStatus";
import { AdvancedTopic } from "./layersTopics/AdvancedTopic";
import { AstronomyPathsTopic } from "./layersTopics/AstronomyPathsTopic";
import { EarthTopic } from "./layersTopics/EarthTopic";
import { PlacesTopic } from "./layersTopics/PlacesTopic";
import { DaylightTopic } from "./layersTopics/DaylightTopic";
import { TimeTopic } from "./layersTopics/TimeTopic";
import { IlluminationTopic } from "./layersTopics/IlluminationTopic";
import { LayerMastersTopic } from "./layersTopics/LayerMastersTopic";
import { MapTopic } from "./layersTopics/MapTopic";
import { MoonAndLibrationTopic } from "./layersTopics/MoonAndLibrationTopic";
import {
  DEFAULT_LAYERS_TOPIC,
  descriptionForLayersTopic,
  type LayersTopicId,
} from "./layersTopicTypes";
import { sceneEditor, type UpdateConfig } from "./sceneEdit";

export type LayersTabProps = {
  /** The topic shown at first. */
  initialTopic?: LayersTopicId;
  config: LibrationConfigV2;
  /** When set, layer checkboxes call into App’s guarded update path (`commitWorkingV2Update`). */
  updateConfig?: UpdateConfig;
  /** Product instant for month-aware map selector (UTC civil month display). */
  productInstantMs?: number;
  /**
   * When false, current-only live layers are hidden. Durable checkboxes stay as-is.
   */
  productTimeLiveEnough?: boolean;
  /**
   * ISS-only status when the orbital track layer is enabled and product time
   * is live-enough. Historical suppression uses {@link productTimeLiveEnough}.
   */
  issConfigStatusHint?: IssConfigStatusHint | null;
  /**
   * Earthquake status when the layer is enabled and product time is live-enough.
   * Historical suppression uses {@link productTimeLiveEnough}.
   */
  earthquakeConfigStatusHint?: EarthquakeConfigStatusHint | null;
  earthquakeProvenance?: EarthquakeProvenance | null;
  cloudsConfigStatusHint?: CloudsConfigStatusHint | null;
  cloudsProvenance?: CloudsProvenance | null;
  auroraStatus?: AuroraStatus | null;
  precipitationStatus?: PrecipitationStatus | null;
  trueColorCloudsStatus?: TrueColorCloudsStatus | null;
  weatherStatuses?: WeatherStatuses;
  colorMapStatuses?: ColorMapStatuses;
  volcanoStatus?: VolcanoStatus | null;
  floodStatus?: FloodStatus | null;
  tropicalStormStatus?: TropicalStormStatus | null;
  wildfireStatus?: WildfireStatus | null;
  lightningStatus?: LightningStatus | null;
  airQualityStatus?: AirQualityStatus | null;
  satelliteStatus?: SatelliteStatus | null;
  aircraftStatus?: string | null;
  /** For the layers read from an archive because another time is shown. */
  archiveStatuses?: ArchiveStatuses;
};

const TOPIC_TEST_IDS: Record<LayersTopicId, string> = {
  map: "layers-topic-map",
  illumination: "layers-topic-illumination",
  advanced: "layers-topic-advanced",
  layerMasters: "layers-topic-layer-masters",
  eclipse: "layers-topic-eclipse",
  astronomyPaths: "layers-topic-astronomy-paths",
  daylight: "layers-topic-daylight",
  spaceObjects: "layers-topic-space-objects",
  places: "layers-topic-places",
  earth: "layers-topic-earth",
  time: "layers-topic-time",
  earthquakes: "layers-topic-earthquakes",
  weather: "layers-topic-weather",
  sea: "layers-topic-sea",
  landRisk: "layers-topic-land-risk",
  moonAndLibration: "layers-topic-moon-and-libration",
};

function LayersTopicBody(props: LayersTabProps & { topic: LayersTopicId }): ReactElement {
  const { topic, config, updateConfig, productInstantMs, productTimeLiveEnough } = props;
  const scene = config.scene;
  const edit = sceneEditor(updateConfig);
  switch (topic) {
    case "map":
      return <MapTopic scene={scene} edit={edit} productInstantMs={productInstantMs} />;
    case "illumination":
      return <IlluminationTopic scene={scene} edit={edit} />;
    case "advanced":
      return <AdvancedTopic scene={scene} edit={edit} />;
    case "layerMasters":
      return (
        <LayerMastersTopic
          scene={scene}
          edit={edit}
          productTimeLiveEnough={productTimeLiveEnough}
          archiveStatuses={props.archiveStatuses}
          issConfigStatusHint={props.issConfigStatusHint}
          earthquakeConfigStatusHint={props.earthquakeConfigStatusHint}
          earthquakeProvenance={props.earthquakeProvenance}
          cloudsConfigStatusHint={props.cloudsConfigStatusHint}
          cloudsProvenance={props.cloudsProvenance}
          auroraStatus={props.auroraStatus}
          precipitationStatus={props.precipitationStatus}
          trueColorCloudsStatus={props.trueColorCloudsStatus}
          weatherStatuses={props.weatherStatuses}
          colorMapStatuses={props.colorMapStatuses}
          volcanoStatus={props.volcanoStatus}
          floodStatus={props.floodStatus}
          wildfireStatus={props.wildfireStatus}
          lightningStatus={props.lightningStatus}
          airQualityStatus={props.airQualityStatus}
          satelliteStatus={props.satelliteStatus}
          tropicalStormStatus={props.tropicalStormStatus}
          aircraftStatus={props.aircraftStatus}
        />
      );
    case "eclipse":
      return <EclipseSystemSection config={config} updateConfig={updateConfig} />;
    case "astronomyPaths":
      return <AstronomyPathsTopic scene={scene} edit={edit} />;
    case "daylight":
      return <DaylightTopic scene={scene} edit={edit} />;
    case "places":
      return <PlacesTopic scene={scene} edit={edit} />;
    case "earth":
      return <EarthTopic scene={scene} edit={edit} />;
    case "time":
      return <TimeTopic scene={scene} edit={edit} />;
    case "spaceObjects":
      return (
        <>
          <IssPresentationSection config={config} updateConfig={updateConfig} />
          <SatellitesSection
            config={config}
            updateConfig={updateConfig}
            satelliteStatus={props.satelliteStatus}
          />
          <PlanetaryObjectsSection
            config={config}
            updateConfig={updateConfig}
            productInstantMs={productInstantMs}
          />
          <MilkyWaySection
            config={config}
            updateConfig={updateConfig}
            productInstantMs={productInstantMs}
          />
        </>
      );
    case "earthquakes":
      return (
        <>
          <EarthquakesSection
            config={config}
            updateConfig={updateConfig}
            earthquakeConfigStatusHint={props.earthquakeConfigStatusHint}
            earthquakeProvenance={props.earthquakeProvenance}
            productTimeLiveEnough={productTimeLiveEnough}
            archiveStatuses={props.archiveStatuses}
          />
          <VolcanoesSection
            config={config}
            updateConfig={updateConfig}
            volcanoStatus={props.volcanoStatus}
          />
          <FloodsSection
            config={config}
            updateConfig={updateConfig}
            floodStatus={props.floodStatus}
          />
          <WildfiresSection
            config={config}
            updateConfig={updateConfig}
            wildfireStatus={props.wildfireStatus}
          />
        </>
      );
    case "sea":
      return (
        <SeaSection
          config={config}
          updateConfig={updateConfig}
          weatherStatuses={props.weatherStatuses}
          colorMapStatuses={props.colorMapStatuses}
        />
      );
    case "landRisk":
      return (
        <LandRiskSection
          config={config}
          updateConfig={updateConfig}
          colorMapStatuses={props.colorMapStatuses}
        />
      );
    case "weather":
      return (
        <>
          <WeatherSection
            config={config}
            updateConfig={updateConfig}
            cloudsConfigStatusHint={props.cloudsConfigStatusHint}
            cloudsProvenance={props.cloudsProvenance}
            auroraStatus={props.auroraStatus}
            precipitationStatus={props.precipitationStatus}
            trueColorCloudsStatus={props.trueColorCloudsStatus}
            lightningStatus={props.lightningStatus}
            airQualityStatus={props.airQualityStatus}
            weatherStatuses={props.weatherStatuses}
            productTimeLiveEnough={productTimeLiveEnough}
            archiveStatuses={props.archiveStatuses}
          />
          <TropicalStormsSection
            config={config}
            updateConfig={updateConfig}
            tropicalStormStatus={props.tropicalStormStatus}
          />
        </>
      );
    case "moonAndLibration":
      return (
        <MoonAndLibrationTopic
          scene={scene}
          edit={edit}
          referenceCityAvailable={
            resolveReferenceCityObserverLocation(config.chrome.displayTime) !== null
          }
        />
      );
  }
}

export function LayersTab(props: LayersTabProps): ReactElement {
  const [topic, setTopic] = useState<LayersTopicId>(props.initialTopic ?? DEFAULT_LAYERS_TOPIC);
  return (
    <div className="config-tab-stack">
      <section className="config-section" aria-labelledby="config-layers-scene-heading">
        <h2 id="config-layers-scene-heading" className="config-section__title">
          Scene layers
        </h2>
        <ConfigStickyTopicNav topic={topic} testId="layers-topic-nav">
          <LayersTopicSelector value={topic} onChange={setTopic} />
        </ConfigStickyTopicNav>
        <div key={topic} data-testid={TOPIC_TEST_IDS[topic]}>
          <p className="config-section__hint">{descriptionForLayersTopic(topic)}</p>
          <LayersTopicBody {...props} topic={topic} />
        </div>
      </section>
    </div>
  );
}
