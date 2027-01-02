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
import { applyFloodsPresentationToScene, floodsPresentationFromScene } from "../../config/v2/sceneConfig";
import { FLOOD_COLORS } from "../../core/floodColors";
import { FLOOD_ALERTS, type FloodAlert } from "../../core/floods";
import type { FloodsPresentation } from "../../core/floodsPresentation";
import { floodStatusCopy, type FloodStatus } from "../../lifecycle/floodStatus";
import { ConfigCheckboxRow } from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

const ALERT_NAMES: Readonly<Record<FloodAlert, string>> = {
  green: "Fewer people hit",
  orange: "Over 100 dead, or 80,000 driven from home",
  red: "Over 1,000 dead, or 800,000 driven from home",
};

export function FloodsSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  floodStatus?: FloodStatus | null;
}): ReactElement {
  const { config, updateConfig, floodStatus } = props;
  const { severeOnly, showLabels } = floodsPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: Partial<FloodsPresentation>): void =>
      patchScene(updateConfig, (base) => applyFloodsPresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Floods</h3>
      <ConfigCheckboxRow
        label="Severe floods only"
        checked={severeOnly}
        onChange={apply && ((next) => apply({ severeOnly: next }))}
      />
      <ConfigCheckboxRow
        label="Countries of floods"
        checked={showLabels}
        onChange={apply && ((next) => apply({ showLabels: next }))}
      />
      <ul className="config-class-key" aria-label="Color key of floods">
        {FLOOD_ALERTS.map((alert) => (
          <li key={alert}>
            <span
              className="config-class-key__swatch"
              style={{ backgroundColor: FLOOD_COLORS[alert] }}
            />
            {ALERT_NAMES[alert]}
          </li>
        ))}
      </ul>
      <p className="config-section__hint" data-testid="flood-topic-status">
        {floodStatus
          ? floodStatusCopy(floodStatus)
          : "Turn on Floods under Show or hide to see where land is flooded, from the list of GDACS."}
      </p>
    </>
  );
}
