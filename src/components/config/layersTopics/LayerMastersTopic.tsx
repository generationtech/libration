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

import {
  NO_ARCHIVE_STATUSES,
  archiveStatusCopy,
  type ArchivedLayer,
  type ArchiveStatuses,
} from "../../../app/archiveStatus";
import type { ReactElement } from "react";
import {
  applyLayerEnablementToScene,
  isSceneLayerEnabled,
  type SceneConfig,
  type SceneContentId,
} from "../../../config/v2/sceneConfig";
import {
  cloudsConfigStatusHintCopy,
  type CloudsConfigStatusHint,
  type CloudsProvenance,
} from "../../../lifecycle/cloudProvenance";
import {
  earthquakeConfigStatusHintCopy,
  type EarthquakeConfigStatusHint,
  type EarthquakeProvenance,
} from "../../../lifecycle/earthquakeProvenance";
import {
  issConfigStatusHintCopy,
  type IssConfigStatusHint,
} from "../../../lifecycle/issTrackProvenance";
import { auroraStatusCopy, type AuroraStatus } from "../../../lifecycle/auroraStatus";
import {
  precipitationStatusCopy,
  type PrecipitationStatus,
} from "../../../lifecycle/precipitationStatus";
import {
  trueColorCloudsStatusCopy,
  type TrueColorCloudsStatus,
} from "../../../lifecycle/trueColorCloudsStatus";
import { WEATHER_MAP_KINDS } from "../../../lifecycle/weatherKinds";
import {
  NO_WEATHER_STATUSES,
  weatherStatusCopy,
  type WeatherStatuses,
} from "../../../lifecycle/weatherStatus";
import {
  tropicalStormStatusCopy,
  type TropicalStormStatus,
} from "../../../lifecycle/tropicalStormStatus";
import { satelliteStatusCopy, type SatelliteStatus } from "../../../lifecycle/satelliteStatus";
import { airQualityStatusCopy, type AirQualityStatus } from "../../../lifecycle/airQualityStatus";
import { lightningStatusCopy, type LightningStatus } from "../../../lifecycle/lightningStatus";
import { wildfireStatusCopy, type WildfireStatus } from "../../../lifecycle/wildfireStatus";
import { floodStatusCopy, type FloodStatus } from "../../../lifecycle/floodStatus";
import { volcanoStatusCopy, type VolcanoStatus } from "../../../lifecycle/volcanoStatus";
import { COLOR_MAP_KINDS } from "../../../core/colorMaps";
import { NO_COLOR_MAP_STATUSES, colorMapStatusCopy, type ColorMapStatuses } from "../../../lifecycle/colorMapStatus";
import { ConfigCheckboxRow } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const LIVE_LAYER_KEYS = new Set<SceneContentId>([
  "globalCloudsIr",
  "aurora",
  "earthquakes",
  "orbitalTracks",
  "liveAircraft",
]);

const LAYER_GROUPS: readonly { title: string; keys: readonly SceneContentId[] }[] = [
  {
    title: "Map",
    keys: ["baseMap", "solarShading", "grid", "locatorGrid", "staticEquirectOverlay"],
  },
  {
    title: "Sun and Moon",
    keys: [
      "subsolarMarker",
      "solarAnalemma",
      "sublunarMarker",
      "lunarGroundTrack",
      "lunarLocus",
      "lunarHorizon",
      "solarEclipse",
      "lunarEclipse",
      "twilightLines",
      "seasonLines",
      "dayLength",
      "tidalPull",
    ],
  },
  { title: "Planets and stars", keys: ["planetaryObjects", "milkyWay"] },
  { title: "Places and routes", keys: ["cityPins", "cityLabels", "routes", "opposites", "shippingLanes", "flightRoutes"] },
  { title: "Earth", keys: ["climateBands", "oceanCurrents", "tectonicPlates", "countryBorders"] },
  { title: "Time", keys: ["timeZones", "civilDates", "solarMeridians"] },
  { title: "Live data", keys: [
      "globalCloudsIr",
      "trueColorClouds",
      "precipitation",
      "lightning",
      "airTemperature",
      "airPressure",
      "wind",
      "jetStream",
      "airQuality",
      "tropicalStorms",
      "aurora",
      "seaTemperature",
      "seaTemperatureAnomaly",
      "seaIce",
      "waves",
      "seaCurrents",
      "earthquakes",
      "volcanoes",
      "floods",
      "wildfires",
      "fireDanger",
      "drought",
      "orbitalTracks",
      "satellites",
      "liveFlight",
      "liveAircraft",
    ] },
];

const LAYER_LABELS: Record<SceneContentId, string> = {
  baseMap: "Base map",
  solarShading: "Solar shading",
  grid: "Grid",
  staticEquirectOverlay: "Map image overlay",
  globalCloudsIr: "Clouds",
  trueColorClouds: "Clouds in true colors",
  precipitation: "Rain and snow",
  lightning: "Lightning",
  airQuality: "Air quality",
  airTemperature: "Temperature",
  airPressure: "Air pressure",
  wind: "Wind",
  jetStream: "Jet stream",
  seaTemperature: "Sea temperature",
  seaTemperatureAnomaly: "Warmer or colder sea",
  seaIce: "Sea ice",
  waves: "Waves",
  seaCurrents: "Daily sea currents",
  fireDanger: "Fire danger",
  drought: "Drought",
  tropicalStorms: "Tropical storms",
  aurora: "Aurora",
  earthquakes: "Earthquakes",
  volcanoes: "Volcanoes",
  floods: "Floods",
  wildfires: "Wildfires",
  liveFlight: "Live flight",
  liveAircraft: "All aircraft",
  orbitalTracks: "ISS orbital track",
  satellites: "Satellites",
  planetaryObjects: "Planets",
  milkyWay: "Milky Way",
  cityPins: "City pins",
  subsolarMarker: "Subsolar marker",
  sublunarMarker: "Sublunar marker",
  lunarGroundTrack: "Lunar ground track",
  lunarLocus: "Lunar locus",
  countryBorders: "Country borders",
  climateBands: "Climate bands",
  dayLength: "Length of day",
  tidalPull: "Pull of the tide",
  locatorGrid: "Locator grid",
  twilightLines: "Twilight lines",
  seasonLines: "Solstice and equinox lines",
  tectonicPlates: "Tectonic plates",
  oceanCurrents: "Ocean currents",
  cityLabels: "City labels",
  routes: "Your routes",
  opposites: "Opposite points",
  shippingLanes: "Shipping lanes",
  flightRoutes: "Flight routes",
  timeZones: "Time zones",
  civilDates: "Dates",
  solarMeridians: "Solar noon and midnight",
  lunarHorizon: "Lunar horizon",
  solarEclipse: "Solar eclipses",
  lunarEclipse: "Lunar eclipses",
  solarAnalemma: "Solar analemma (ground track)",
};

const LAYER_TITLES: Partial<Record<SceneContentId, string>> = {
  lunarGroundTrack:
    "Shows the geographic path of the point on Earth directly beneath the Moon around the time shown.",
  lunarLocus:
    "The small loop traced by the point beneath the Moon when it is marked once each lunar day.",
  countryBorders:
    "Borders on land as they are today. Dashed where they are disputed or were never fixed.",
  climateBands:
    "The tropical, temperate, and polar parts of the world, by how high the Sun can stand. For climates by weather, choose the Köppen base map.",
  dayLength:
    "How many hours the Sun is up on the day shown, from pole to pole, and where it does not set or does not rise.",
  tidalPull:
    "How high Sun and Moon would raise a still sea that covered the whole Earth. This is their pull, not the water at a coast.",
  locatorGrid:
    "The letters and numbers by which radio amateurs say where they are. Zoom in for the squares.",
  twilightLines: "Where the Sun rises and sets right now, and where each twilight begins and ends.",
  seasonLines:
    "Where day and night meet today, and where they meet on the longest and shortest day and when both are equal.",
  tectonicPlates:
    "Where the plates of Earth part, meet, and slide past each other. Teeth point from the plate that goes under to the one that stays up.",
  oceanCurrents:
    "The mean flow at the surface of the sea over a year, from drifting buoys. Coral where the water is warmer than usual for its latitude, blue where it is colder.",
  cityLabels:
    "The cities of the world, more of them the closer you look. Capitals have a ring.",
  routes:
    "The shortest ways between your pins, with their length. Make them under Pins.",
  opposites:
    "The places straight through the Earth from your pins.",
  shippingLanes:
    "The shortest ways by sea between large ports, wider where more of them meet. Not where ships are now.",
  flightRoutes:
    "The shortest ways between cities that had flights between them in 2019. Not where aircraft are now.",
  timeZones: "Lines where clocks change at the time shown, and what they are set to.",
  civilDates: "The date line, where it is midnight by the clock, and the date on each side.",
  solarMeridians:
    "Where the Sun is at its highest and at its lowest right now. Clocks there may be an hour or more off.",
  lunarHorizon:
    "Where the Moon is rising and setting right now, and where it is up in a dark sky.",
  solarEclipse:
    "The path and reach of a solar eclipse. Nothing is drawn unless an eclipse is near.",
  planetaryObjects:
    "Where each planet is directly overhead. Its look is set under Space objects.",
  milkyWay:
    "Where the Milky Way is directly overhead. Its look is set under Space objects.",
  lunarEclipse:
    "Earth's shadow on the Moon, and where the eclipse can be seen. Nothing is drawn unless an eclipse is near.",
  globalCloudsIr:
    "Clouds from weather satellites. Neighboring areas can be from different times, and the poles are not covered. Its look is set under Weather.",
  trueColorClouds:
    "Clouds, land, and sea as seen from space at the time shown, half an hour old at best, and back to 2000. By day it covers the other maps in color. Its look is set under Weather.",
  precipitation:
    "Where it rains and snows, measured by satellites. The newest image is a few hours old. Its colors are explained under Weather.",
  airQuality:
    "How clean or dirty the air is at great cities and at your pins, as a number and its color, from 2013 in Europe and 2022 elsewhere to about four days ahead. Your pins are sent to Open-Meteo for it. Its index and color key are under Weather.",
  lightning:
    "Where lightning struck in the half hour before the time shown, ten to twenty-five minutes old at best. It fades as it gets older. Its look, and where none is known, are explained under Weather.",
  airTemperature:
    "How warm the air is near the ground, from 1940 to nine days ahead. Click the map to read it there. Its colors are explained under Weather.",
  airPressure:
    "Lines of equal air pressure with highs and lows, as on a weather map, from 1940 to nine days ahead. Click the map to read it there. Its look is set under Weather.",
  wind:
    "Arrows that run with the wind near the ground, from 1940 to nine days ahead. Click the map for its speed and gusts there. Its colors are explained under Weather.",
  jetStream:
    "The strong winds ten kilometers up that steer the weather and carry or slow airliners, from 1940 to nine days ahead. Its colors are explained under Weather.",
  seaTemperature:
    "How warm the surface of the sea is, one map a day since 1981. Click the sea to read it there. Its colors are explained under Sea.",
  seaTemperatureAnomaly:
    "Where the sea is warmer or colder than usual for the day of the year, as in an El Niño, since 2002. Best without Sea temperature. Its colors are explained under Sea.",
  fireDanger:
    "How easily a fire would spread in the weather of the day, one map a day since 2024 and a forecast for the days to come. Its colors are explained under Fire danger and drought.",
  drought:
    "Where drought is likely to harm crops, one map for every ten days since 2010. Its colors are explained under Fire danger and drought.",
  seaIce:
    "How much of the sea is covered by ice, one map a day since 2002. Its colors are explained under Sea.",
  waves:
    "How high the waves of the sea are and which way they run, from 1940 to nine days ahead. Click the sea to read it there. Its colors are explained under Sea.",
  seaCurrents:
    "How the sea flowed on that day, with its eddies, from 1993 to nine days ahead. Nothing is known of most of 2024. Its colors are explained under Sea.",
  tropicalStorms:
    "Hurricanes, typhoons, and cyclones: where they are, the way they came, and the ways they may go. Click one for its strength. Its look is set under Weather.",
  liveFlight:
    "The flight you looked up under Flights, and the way it came. Dashed where nobody received its signal.",
  liveAircraft:
    "Every aircraft in the air that OpenSky hears, all over the world. It needs your own free account, which you enter under Extras.",
  volcanoes:
    "Volcanoes that are erupting at the time shown, now or since 1980. Click one to see how long. Its look, and the resting ones, are set under Earthquakes, volcanoes, floods, fires.",
  floods:
    "Where land is flooded at the time shown, now or since 1985. The more people are hit, the larger the mark. Click one to see how long. Its look is set under Earthquakes, volcanoes, floods, fires.",
  wildfires:
    "Fires that satellites saw in the day before the time shown, now or since 2002. The stronger the fire, the larger its mark. Zoom in for more, and click one for its strength. Its look is set under Earthquakes, volcanoes, floods, fires.",
  satellites:
    "Tiangong, Hubble, and groups of satellites that you choose, each over the place beneath it, with the area it can be seen from. Click one for its height. Choose them under Space objects.",
  aurora:
    "Where the aurora may be overhead in the next hour, where the sky is dark. Its brightness is set under Weather.",
};

const ARCHIVED_LAYERS: readonly ArchivedLayer[] = ["iss", "earthquakes", "clouds"];

export type LayerMastersTopicProps = {
  scene: SceneConfig;
  edit?: EditScene;
  productTimeLiveEnough?: boolean;
  archiveStatuses?: ArchiveStatuses;
  issConfigStatusHint?: IssConfigStatusHint | null;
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
};

export function LayerMastersTopic({
  scene,
  edit,
  productTimeLiveEnough,
  archiveStatuses = NO_ARCHIVE_STATUSES,
  issConfigStatusHint,
  earthquakeConfigStatusHint,
  earthquakeProvenance,
  cloudsConfigStatusHint,
  cloudsProvenance,
  auroraStatus,
  precipitationStatus,
  trueColorCloudsStatus,
  weatherStatuses = NO_WEATHER_STATUSES,
  colorMapStatuses = NO_COLOR_MAP_STATUSES,
  volcanoStatus,
  floodStatus,
  tropicalStormStatus,
  wildfireStatus,
  lightningStatus,
  airQualityStatus,
  satelliteStatus,
  aircraftStatus,
}: LayerMastersTopicProps): ReactElement {
  const pastLayers = ARCHIVED_LAYERS.filter((layer) => archiveStatuses[layer] !== null);
  const liveHidden =
    productTimeLiveEnough === false &&
    pastLayers.length === 0 &&
    !precipitationStatus &&
    !trueColorCloudsStatus &&
    WEATHER_MAP_KINDS.every((kind) => weatherStatuses[kind] === null) &&
    COLOR_MAP_KINDS.every((kind) => colorMapStatuses[kind] === null) &&
    !volcanoStatus &&
    !floodStatus &&
    !tropicalStormStatus &&
    !wildfireStatus &&
    !lightningStatus &&
    !airQualityStatus &&
    !satelliteStatus;
  return (
    <>
      {LAYER_GROUPS.map(({ title, keys }) => (
        <section key={title}>
          <h3 className="config-section__title config-section__title--sub">{title}</h3>
          {keys.map((key) => (
            <ConfigCheckboxRow
              key={key}
              label={LAYER_LABELS[key]}
              title={
                liveHidden && LIVE_LAYER_KEYS.has(key)
                  ? "Live only — hidden while another time is shown"
                  : LAYER_TITLES[key]
              }
              checked={isSceneLayerEnabled(scene, key)}
              onChange={
                edit &&
                ((checked) => edit((s) => applyLayerEnablementToScene(s, { [key]: checked })))
              }
            />
          ))}
        </section>
      ))}
      {liveHidden ? (
        <p className="config-section__hint" data-testid="live-only-suppressed-hint">
          Live data is hidden while another time is shown.
        </p>
      ) : null}
      {pastLayers.map((layer) => (
        <p key={layer} className="config-section__hint" data-testid={`archive-status-${layer}`}>
          {archiveStatusCopy(layer, archiveStatuses[layer]!)}
        </p>
      ))}
      {issConfigStatusHint === "unavailable" ||
      issConfigStatusHint === "degraded" ||
      issConfigStatusHint === "loading" ? (
        <p className="config-section__hint" data-testid="iss-status-hint">
          {issConfigStatusHintCopy(issConfigStatusHint)}
        </p>
      ) : null}
      {earthquakeConfigStatusHint === "unavailable" ||
      earthquakeConfigStatusHint === "loading" ||
      earthquakeConfigStatusHint === "live" ||
      earthquakeConfigStatusHint === "stale" ||
      earthquakeConfigStatusHint === "fixture" ? (
        <p className="config-section__hint" data-testid="earthquake-status-hint">
          {earthquakeConfigStatusHintCopy(
            earthquakeConfigStatusHint,
            earthquakeProvenance ?? null,
          )}
        </p>
      ) : null}
      {cloudsConfigStatusHint === "unavailable" ||
      cloudsConfigStatusHint === "loading" ||
      cloudsConfigStatusHint === "recent" ||
      cloudsConfigStatusHint === "stale" ||
      cloudsConfigStatusHint === "mixed" ||
      cloudsConfigStatusHint === "fixture" ? (
        <p className="config-section__hint" data-testid="clouds-status-hint">
          {cloudsConfigStatusHintCopy(
            cloudsConfigStatusHint,
            cloudsProvenance ?? null,
          )}
        </p>
      ) : null}
      {trueColorCloudsStatus ? (
        <p className="config-section__hint" data-testid="trueColorClouds-status-hint">
          {trueColorCloudsStatusCopy(trueColorCloudsStatus)}
        </p>
      ) : null}
      {precipitationStatus ? (
        <p className="config-section__hint" data-testid="precipitation-status-hint">
          {precipitationStatusCopy(precipitationStatus)}
        </p>
      ) : null}
      {WEATHER_MAP_KINDS.map((kind) => {
        const status = weatherStatuses[kind];
        return status ? (
          <p key={kind} className="config-section__hint" data-testid={`${kind}-status-hint`}>
            {weatherStatusCopy(kind, status)}
          </p>
        ) : null;
      })}
      {COLOR_MAP_KINDS.map((kind) => {
        const status = colorMapStatuses[kind];
        return status ? (
          <p key={kind} className="config-section__hint" data-testid={`${kind}-status-hint`}>
            {colorMapStatusCopy(kind, status)}
          </p>
        ) : null;
      })}
      {tropicalStormStatus ? (
        <p className="config-section__hint" data-testid="tropical-storm-status-hint">
          {tropicalStormStatusCopy(tropicalStormStatus)}
        </p>
      ) : null}
      {lightningStatus ? (
        <p className="config-section__hint" data-testid="lightning-status-hint">
          {lightningStatusCopy(lightningStatus)}
        </p>
      ) : null}
      {airQualityStatus ? (
        <p className="config-section__hint" data-testid="air-quality-status-hint">
          {airQualityStatusCopy(airQualityStatus)}
        </p>
      ) : null}
      {wildfireStatus ? (
        <p className="config-section__hint" data-testid="wildfire-status-hint">
          {wildfireStatusCopy(wildfireStatus)}
        </p>
      ) : null}
      {satelliteStatus ? (
        <p className="config-section__hint" data-testid="satellite-status-hint">
          {satelliteStatusCopy(satelliteStatus)}
        </p>
      ) : null}
      {volcanoStatus ? (
        <p className="config-section__hint" data-testid="volcano-status-hint">
          {volcanoStatusCopy(volcanoStatus)}
        </p>
      ) : null}
      {floodStatus ? (
        <p className="config-section__hint" data-testid="flood-status-hint">
          {floodStatusCopy(floodStatus)}
        </p>
      ) : null}
      {aircraftStatus ? (
        <p className="config-section__hint" data-testid="aircraft-status-hint">
          {aircraftStatus}
        </p>
      ) : null}
      {auroraStatus ? (
        <p className="config-section__hint" data-testid="aurora-status-hint">
          {auroraStatusCopy(auroraStatus)}
        </p>
      ) : null}
    </>
  );
}
