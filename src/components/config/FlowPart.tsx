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
  applyFlowPresentationToScene,
  flowPresentationFromScene,
} from "../../config/v2/sceneConfig";
import type { FlowKind } from "../../core/flow";
import { FLOW_DENSITY_IDS, type FlowPresentation } from "../../core/flowPresentation";
import { weatherStatusCopy, type WeatherStatuses } from "../../lifecycle/weatherStatus";
import { ConfigCheckboxRow, ConfigSelectRow, capitalizedOptions } from "./ConfigFieldRows";
import { LayerOpacityRow } from "./LayerOpacityRow";
import { patchScene, type UpdateConfig } from "./sceneEdit";
import { FlowKey } from "./FlowKey";

const DENSITY_OPTIONS = capitalizedOptions(FLOW_DENSITY_IDS);

const TEXTS: Readonly<Record<FlowKind, Readonly<{ name: string; about: string }>>> = {
  wind: {
    name: "Wind",
    about:
      "The wind ten meters above the ground, which the arrows follow. Longer and faster arrows are stronger wind. Click the map for its speed and where it comes from, and since November 2024 for its gusts. From the same sources as Temperature. Contains modified ECMWF open data and modified Copernicus Climate Change Service information (ERA5), both CC BY 4.0.",
  },
  jetStream: {
    name: "Jet stream",
    about:
      "The wind some ten kilometers (34,000 feet) up, where airliners fly, drawn only where it is stronger than 110 km/h. It steers the highs and lows below it. From the same sources as Wind.",
  },
};

/** The part of the settings about one of the layers that arrows show. */
export function FlowPart({
  kind,
  config,
  updateConfig,
  statuses,
}: {
  kind: FlowKind;
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  statuses?: WeatherStatuses;
}): ReactElement {
  const { density, isMoving } = flowPresentationFromScene(config.scene, kind);
  const { name, about } = TEXTS[kind];
  const status = statuses?.[kind];
  const apply =
    updateConfig &&
    ((patch: { [K in keyof FlowPresentation]?: unknown }): void =>
      patchScene(updateConfig, (base) => applyFlowPresentationToScene(base, kind, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">{name}</h3>
      <LayerOpacityRow
        layerId={kind}
        label={`${name} opacity`}
        title={`How solid the arrows of the ${name.toLowerCase()} look.`}
        config={config}
        updateConfig={updateConfig}
      />
      <ConfigSelectRow
        label={`${name} arrows`}
        value={density}
        options={DENSITY_OPTIONS}
        onChange={apply && ((next) => apply({ density: next }))}
      />
      <ConfigCheckboxRow
        label={`Moving ${name.toLowerCase()} arrows`}
        title="They stand still when your device asks for less motion."
        checked={isMoving}
        onChange={apply && ((next) => apply({ isMoving: next }))}
      />
      <FlowKey kind={kind} />
      <p className="config-section__hint" data-testid={`${kind}-topic-status`}>
        {status
          ? weatherStatusCopy(kind, status)
          : `Turn on ${name} under Show or hide to load the newest forecast.`}
      </p>
      <p className="config-section__hint">{about}</p>
    </>
  );
}
