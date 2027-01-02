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
import type { ColorMapKind } from "../../core/colorMaps";
import { colorMapStatusCopy, type ColorMapStatus } from "../../lifecycle/colorMapStatus";
import { LayerOpacityRow } from "./LayerOpacityRow";
import type { UpdateConfig } from "./sceneEdit";

/** The settings, the key, and the state of one map of the sea or of dry land. */
export function ColorMapPart({
  kind,
  title,
  about,
  colorKey,
  config,
  updateConfig,
  status,
}: {
  kind: ColorMapKind;
  title: string;
  about: string;
  colorKey: ReactElement;
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  status: ColorMapStatus | null;
}): ReactElement {
  return (
    <>
      <h3 className="config-section__title config-section__title--sub">{title}</h3>
      <LayerOpacityRow
        layerId={kind}
        label={`${title} opacity`}
        title={`How solid the colors of ${title.toLowerCase()} look.`}
        config={config}
        updateConfig={updateConfig}
      />
      {colorKey}
      <p className="config-section__hint">{about}</p>
      <p className="config-section__hint" data-testid={`${kind}-topic-status`}>
        {status
          ? colorMapStatusCopy(kind, status)
          : `Turn on ${title} under Show or hide to load the newest map.`}
      </p>
    </>
  );
}
