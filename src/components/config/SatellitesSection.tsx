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
  applySatellitesPresentationToScene,
  satellitesPresentationFromScene,
} from "../../config/v2/sceneConfig";
import {
  SATELLITE_GROUP_IDS,
  type SatelliteAreas,
  type SatelliteGroupId,
  type SatelliteGroupLook,
  type SatellitesPresentation,
} from "../../core/satellitesPresentation";
import { satelliteStatusCopy, type SatelliteStatus } from "../../lifecycle/satelliteStatus";
import { ConfigCheckboxRow, ConfigColorRow, ConfigSelectRow } from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

const GROUP_LABELS: Record<SatelliteGroupId, { label: string; title: string }> = {
  tiangong: { label: "Tiangong", title: "The Chinese space station." },
  hubble: { label: "Hubble", title: "The Hubble Space Telescope." },
  weather: { label: "Weather satellites", title: "Those that take the pictures behind the forecasts." },
  navigation: {
    label: "Navigation satellites",
    title: "GPS, GLONASS, Galileo, BeiDou, and those that help them.",
  },
  amateur: { label: "Amateur radio satellites", title: "Those that radio amateurs talk through." },
  bright: {
    label: "Brightest satellites",
    title: "The ones that are easiest to see with the naked eye, many of them spent rockets.",
  },
};

const AREA_OPTIONS: readonly { value: SatelliteAreas; label: string }[] = [
  { value: "main", label: "Tiangong, Hubble, and a clicked one" },
  { value: "all", label: "All satellites" },
  { value: "none", label: "None" },
];

export function SatellitesSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  satelliteStatus?: SatelliteStatus | null;
}): ReactElement {
  const { config, updateConfig, satelliteStatus } = props;
  const { groups, areas, paths, names } = satellitesPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: Partial<SatellitesPresentation>): void =>
      patchScene(updateConfig, (base) => applySatellitesPresentationToScene(base, patch)));
  const applyLook =
    apply &&
    ((id: SatelliteGroupId, look: Partial<SatelliteGroupLook>): void =>
      apply({ groups: { ...groups, [id]: { ...groups[id], ...look } } }));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Satellites</h3>
      {SATELLITE_GROUP_IDS.flatMap((id) => {
        const { label, title } = GROUP_LABELS[id];
        const { shown, color } = groups[id];
        return [
          <ConfigCheckboxRow
            key={id}
            label={label}
            title={title}
            checked={shown}
            onChange={applyLook && ((next) => applyLook(id, { shown: next }))}
          />,
          ...(shown
            ? [
                <ConfigColorRow
                  key={`${id}-color`}
                  label={`${label} color`}
                  value={color}
                  onChange={applyLook && ((next) => applyLook(id, { color: next }))}
                />,
              ]
            : []),
        ];
      })}
      <ConfigSelectRow
        label="Visibility areas"
        title="Inside its area a satellite is above the horizon."
        value={areas}
        options={AREA_OPTIONS}
        onChange={apply && ((next: SatelliteAreas) => apply({ areas: next }))}
      />
      <ConfigCheckboxRow
        label="Next orbit"
        title="The way ahead of Tiangong, Hubble, and a clicked satellite, once around the Earth."
        checked={paths}
        onChange={apply && ((next) => apply({ paths: next }))}
      />
      <ConfigCheckboxRow
        label="Satellite names"
        title="Of a large group, only while few of it are in view."
        checked={names}
        onChange={apply && ((next) => apply({ names: next }))}
      />
      <p className="config-section__hint" data-testid="satellite-topic-status">
        {satelliteStatus
          ? satelliteStatusCopy(satelliteStatus)
          : "Turn on Satellites under Show or hide to see where they are, and the area each can be seen from."}
      </p>
    </>
  );
}
