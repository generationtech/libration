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
  applyWildfiresPresentationToScene,
  wildfiresPresentationFromScene,
} from "../../config/v2/sceneConfig";
import type { WildfiresPresentation } from "../../core/wildfiresPresentation";
import { wildfireStatusCopy, type WildfireStatus } from "../../lifecycle/wildfireStatus";
import { ConfigCheckboxRow, ConfigColorRow } from "./ConfigFieldRows";
import { patchScene, type UpdateConfig } from "./sceneEdit";

export function WildfiresSection(props: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  wildfireStatus?: WildfireStatus | null;
}): ReactElement {
  const { config, updateConfig, wildfireStatus } = props;
  const { color, strongOnly } = wildfiresPresentationFromScene(config.scene);
  const apply =
    updateConfig &&
    ((patch: Partial<WildfiresPresentation>): void =>
      patchScene(updateConfig, (base) => applyWildfiresPresentationToScene(base, patch)));
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">Wildfires</h3>
      <ConfigColorRow
        label="Fire color"
        value={color}
        onChange={apply && ((next) => apply({ color: next }))}
      />
      <ConfigCheckboxRow
        label="Strong fires only"
        title="Leaves out the many small fires, most of them on farms."
        checked={strongOnly}
        onChange={apply && ((next) => apply({ strongOnly: next }))}
      />
      <p className="config-section__hint" data-testid="wildfire-topic-status">
        {wildfireStatus
          ? wildfireStatusCopy(wildfireStatus)
          : "Turn on Wildfires under Show or hide to see where satellites saw fire in the past day."}
      </p>
    </>
  );
}
