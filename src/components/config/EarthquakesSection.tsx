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
  applyEarthquakePresentationToScene,
  earthquakePresentationFromScene,
  isSceneLayerEnabled,
} from "../../config/v2/sceneConfig";
import {
  EARTHQUAKE_LABEL_MIN_MAGNITUDE_IDS,
  EARTHQUAKE_MAX_AGE_IDS,
  EARTHQUAKE_MIN_MAGNITUDE_IDS,
  earthquakeLabelMinMagnitudeLabel,
  earthquakeMaxAgeLabel,
  earthquakeMinMagnitudeLabel,
  type EarthquakeLabelMinMagnitudeId,
  type EarthquakeMaxAgeId,
  type EarthquakeMinMagnitudeId,
  type EarthquakePresentation,
} from "../../core/earthquakePresentation";
import {
  earthquakeConfigStatusHintCopy,
  type EarthquakeConfigStatusHint,
  type EarthquakeProvenance,
} from "../../lifecycle/earthquakeProvenance";
import { ConfigControlRow } from "./ConfigControlRow";
import { patchScene, type UpdateConfig } from "./sceneEdit";

export function EarthquakesSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  earthquakeConfigStatusHint?: EarthquakeConfigStatusHint | null;
  earthquakeProvenance?: EarthquakeProvenance | null;
  productTimeLiveEnough?: boolean;
  archiveStatuses?: ArchiveStatuses;
}): ReactElement {
  const {
    config,
    updateConfig,
    earthquakeConfigStatusHint,
    earthquakeProvenance,
    productTimeLiveEnough,
    archiveStatuses,
  } = props;
  const pastStatus = archiveStatuses?.earthquakes ?? null;
  const mutable = Boolean(updateConfig);
  const scene = config.scene;
  const pres = earthquakePresentationFromScene(scene);

  const apply = (patch: Partial<EarthquakePresentation>): void => {
    patchScene(updateConfig, (base) => applyEarthquakePresentationToScene(base, patch));
  };

  const statusText =
    earthquakeConfigStatusHint !== undefined && earthquakeConfigStatusHint !== null
      ? earthquakeConfigStatusHintCopy(earthquakeConfigStatusHint, earthquakeProvenance ?? null)
      : null;

  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Data</h3>
      <ConfigControlRow label="Minimum magnitude">
        <select
          className="config-input"
          disabled={!mutable}
          aria-label="Minimum magnitude"
          title="Hide earthquakes smaller than this magnitude."
          value={pres.minMagnitude}
          onChange={
            mutable
              ? (e) => {
                  apply({
                    minMagnitude: e.currentTarget.value as EarthquakeMinMagnitudeId,
                  });
                }
              : undefined
          }
        >
          {EARTHQUAKE_MIN_MAGNITUDE_IDS.map((id) => (
            <option key={id} value={id}>
              {earthquakeMinMagnitudeLabel(id)}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      <ConfigControlRow label="Maximum age">
        <select
          className="config-input"
          disabled={!mutable}
          aria-label="Maximum age"
          title="Hide earthquakes older than this."
          value={pres.maxAge}
          onChange={
            mutable
              ? (e) => {
                  apply({ maxAge: e.currentTarget.value as EarthquakeMaxAgeId });
                }
              : undefined
          }
        >
          {EARTHQUAKE_MAX_AGE_IDS.map((id) => (
            <option key={id} value={id}>
              {earthquakeMaxAgeLabel(id)}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      <ConfigControlRow label="Earthquakes only">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          checked={pres.earthquakesOnly}
          readOnly={!mutable}
          disabled={!mutable}
          tabIndex={mutable ? 0 : -1}
          aria-label="Earthquakes only"
          title="Exclude quarry blasts, explosions, and other non-earthquake USGS event types."
          onChange={
            mutable
              ? (e) => {
                  apply({ earthquakesOnly: e.currentTarget.checked });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <h3 className="config-section__title config-section__title--sub">Labels</h3>
      <ConfigControlRow label="Show earthquake labels">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          checked={pres.showLabels}
          readOnly={!mutable}
          disabled={!mutable}
          tabIndex={mutable ? 0 : -1}
          aria-label="Show earthquake labels"
          title="Label earthquakes on the map."
          onChange={
            mutable
              ? (e) => {
                  apply({ showLabels: e.currentTarget.checked });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Label minimum magnitude">
        <select
          className="config-input"
          disabled={!mutable || !pres.showLabels}
          aria-label="Label minimum magnitude"
          title="Label earthquakes at or above this magnitude. Zooming in labels smaller ones too. Does not hide markers."
          value={pres.labelMinMagnitude}
          onChange={
            mutable
              ? (e) => {
                  apply({
                    labelMinMagnitude: e.currentTarget
                      .value as EarthquakeLabelMinMagnitudeId,
                  });
                }
              : undefined
          }
        >
          {EARTHQUAKE_LABEL_MIN_MAGNITUDE_IDS.map((id) => (
            <option key={id} value={id}>
              {earthquakeLabelMinMagnitudeLabel(id)}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      <ConfigControlRow label="Show label on hover">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          checked={pres.showLabelOnHover}
          readOnly={!mutable}
          disabled={!mutable}
          tabIndex={mutable ? 0 : -1}
          aria-label="Show label on hover"
          title="Show an earthquake's label while the pointer is over it."
          onChange={
            mutable
              ? (e) => {
                  apply({ showLabelOnHover: e.currentTarget.checked });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <h3 className="config-section__title config-section__title--sub">Status</h3>
      {statusText !== null ? (
        <p className="config-section__hint" data-testid="earthquake-topic-status">
          {statusText}
        </p>
      ) : isSceneLayerEnabled(config.scene, "earthquakes") && productTimeLiveEnough === false ? (
        <p className="config-section__hint" data-testid="earthquake-topic-status">
          {pastStatus
            ? archiveStatusCopy("earthquakes", pastStatus)
            : "Live data is hidden while another time is shown."}
        </p>
      ) : (
        <p className="config-section__hint" data-testid="earthquake-topic-status">
          Turn on Earthquakes under Show or hide to load live USGS data.
        </p>
      )}
    </>
  );
}
