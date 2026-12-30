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
import { ConfigCheckboxRow } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const LIVE_LAYER_KEYS = new Set<SceneContentId>([
  "globalCloudsIr",
  "earthquakes",
  "orbitalTracks",
]);

const LAYER_GROUPS: readonly { title: string; keys: readonly SceneContentId[] }[] = [
  {
    title: "Map",
    keys: ["baseMap", "solarShading", "grid", "cityPins", "staticEquirectOverlay"],
  },
  {
    title: "Sun and Moon",
    keys: [
      "subsolarMarker",
      "solarAnalemma",
      "sublunarMarker",
      "lunarGroundTrack",
      "lunarLocus",
      "solarEclipse",
      "lunarEclipse",
    ],
  },
  { title: "Planets and stars", keys: ["planetaryObjects", "milkyWay"] },
  { title: "Live data", keys: ["globalCloudsIr", "earthquakes", "orbitalTracks"] },
];

const LAYER_LABELS: Record<SceneContentId, string> = {
  baseMap: "Base map",
  solarShading: "Solar shading",
  grid: "Grid",
  staticEquirectOverlay: "Static equirect overlay",
  globalCloudsIr: "Clouds",
  earthquakes: "Earthquakes",
  orbitalTracks: "ISS orbital track",
  planetaryObjects: "Planets",
  milkyWay: "Milky Way",
  cityPins: "City pins",
  subsolarMarker: "Subsolar marker",
  sublunarMarker: "Sublunar marker",
  lunarGroundTrack: "Lunar ground track",
  lunarLocus: "Lunar locus",
  solarEclipse: "Solar eclipses",
  lunarEclipse: "Lunar eclipses",
  solarAnalemma: "Solar analemma (ground track)",
};

const LAYER_TITLES: Partial<Record<SceneContentId, string>> = {
  lunarGroundTrack:
    "Shows the geographic path of the point on Earth directly beneath the Moon around the current product time.",
  lunarLocus:
    "Shows the Moon's compact sublunar figure traced over one mean-lunar-day sampling cycle.",
  solarEclipse:
    "Shows NASA-derived solar eclipse geography: the live footprint when an eclipse is active, and forecast path/region for upcoming events inside the forecast horizon. Default on; nothing is drawn when no event is relevant.",
  planetaryObjects:
    "Mercury through Neptune plus Pluto as terrestrial sub-object points, optional ground tracks, and planetary loci. Presentation lives under Space objects.",
  milkyWay:
    "Galactic plane and approximate Milky Way band as terrestrial zenith projections. Presentation lives under Space objects. Not naked-eye visibility.",
  lunarEclipse:
    "Shows NASA-derived lunar eclipse geography: Earth-shadow treatment on the Moon glyph and the terrestrial region where the Moon is above the geometric horizon. Default on; nothing is drawn when no event is relevant.",
  globalCloudsIr:
    "Recent satellite-derived cloud depiction from the freshest valid geostationary observations (GOES, Meteosat, Himawari) with the EUMETSAT global ring as coverage backstop. Adjacent sectors may have different observation times. Polar holes stay transparent. Not a cloud mask or optical thickness. Presentation lives under Weather.",
};

export type LayerMastersTopicProps = {
  scene: SceneConfig;
  edit?: EditScene;
  productTimeLiveEnough?: boolean;
  issConfigStatusHint?: IssConfigStatusHint | null;
  earthquakeConfigStatusHint?: EarthquakeConfigStatusHint | null;
  earthquakeProvenance?: EarthquakeProvenance | null;
  cloudsConfigStatusHint?: CloudsConfigStatusHint | null;
  cloudsProvenance?: CloudsProvenance | null;
};

export function LayerMastersTopic({
  scene,
  edit,
  productTimeLiveEnough,
  issConfigStatusHint,
  earthquakeConfigStatusHint,
  earthquakeProvenance,
  cloudsConfigStatusHint,
  cloudsProvenance,
}: LayerMastersTopicProps): ReactElement {
  const liveHidden = productTimeLiveEnough === false;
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
                  ? "Live-only — hidden at historical product time"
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
          Live-only data is hidden while viewing another product time.
        </p>
      ) : null}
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
    </>
  );
}
