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
  applyTropicalStormsPresentationToScene,
  tropicalStormsPresentationFromScene,
} from "../../config/v2/sceneConfig";
import {
  STORM_FORECAST_DAYS,
  type TropicalStormsPresentation,
} from "../../core/tropicalStormsPresentation";
import {
  tropicalStormStatusCopy,
  type TropicalStormStatus,
} from "../../lifecycle/tropicalStormStatus";
import { ConfigCheckboxRow, ConfigSelectRow } from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

const PARTS: readonly {
  key: Exclude<keyof TropicalStormsPresentation, "forecastDays">;
  label: string;
  title: string;
}[] = [
  { key: "showTrack", label: "Path so far", title: "The way each storm has come, colored by how strong it was." },
  {
    key: "showForecast",
    label: "Official forecast",
    title: "Dashed, with a dot for every day. From the warning center in charge.",
  },
  {
    key: "showRuns",
    label: "Possible paths",
    title: "ECMWF works out its forecast 51 times, each from a slightly different start. One line for each.",
  },
  {
    key: "showPlume",
    label: "Likelihood",
    title: "The brighter, the more of those 51 paths pass within 120 km.",
  },
  { key: "showReach", label: "Reach of the wind", title: "How far winds of 34, 50, and 64 knots reach now." },
  {
    key: "showForming",
    label: "Storms that may form",
    title: "Rings where at least a fifth of the 51 forecasts have a new storm.",
  },
  {
    key: "showOutcome",
    label: "What came after",
    title: "At a past time: a dotted white line where the storm really went.",
  },
  { key: "showLabels", label: "Storm names", title: "Names, and the hours of the forecast." },
];

const FORECAST_OPTIONS = STORM_FORECAST_DAYS.map((days) => ({
  value: String(days),
  label: `${days} days`,
}));

export function TropicalStormsSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  tropicalStormStatus?: TropicalStormStatus | null;
}): ReactElement {
  const { config, updateConfig, tropicalStormStatus } = props;
  const presentation = tropicalStormsPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: { [K in keyof TropicalStormsPresentation]?: unknown }): void =>
      patchScene(updateConfig, (base) => applyTropicalStormsPresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Tropical storms</h3>
      {PARTS.map(({ key, label, title }) => (
        <ConfigCheckboxRow
          key={key}
          label={label}
          title={title}
          checked={presentation[key]}
          onChange={apply && ((next) => apply({ [key]: next }))}
        />
      ))}
      <ConfigSelectRow
        label="Look ahead"
        title="How far ahead the possible paths, the likelihood, and storms that may form go."
        value={String(presentation.forecastDays)}
        options={FORECAST_OPTIONS}
        disabled={!presentation.showRuns && !presentation.showPlume && !presentation.showForming}
        onChange={apply && ((next) => apply({ forecastDays: next }))}
      />
      <p className="config-section__hint" data-testid="tropical-storm-topic-status">
        {tropicalStormStatus
          ? tropicalStormStatusCopy(tropicalStormStatus)
          : "Turn on Tropical storms under Show or hide to see hurricanes, typhoons, and cyclones, and where they may go."}
      </p>
    </>
  );
}
