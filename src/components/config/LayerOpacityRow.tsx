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
  LAYER_OPACITY_DEFAULTS,
  applyLayerOpacityToScene,
  layerOpacityFromScene,
  type AdjustableOpacityLayerId,
} from "../../config/v2/sceneConfig";
import { ConfigControlRow } from "./ConfigControlRow";
import { patchScene, type UpdateConfig } from "./sceneEdit";

export function LayerOpacityRow({
  layerId,
  label,
  title,
  config,
  updateConfig,
}: {
  layerId: AdjustableOpacityLayerId;
  label: string;
  title: string;
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
}): ReactElement {
  const opacity = layerOpacityFromScene(config.scene, layerId);
  const set =
    updateConfig &&
    ((next: number) =>
      patchScene(updateConfig, (base) => applyLayerOpacityToScene(base, layerId, next)));
  return (
    <ConfigControlRow label={label}>
      <div className="config-slider">
        <div className="config-slider__line">
          <input
            type="range"
            className="config-input"
            min={0}
            max={1}
            step={0.05}
            disabled={!set}
            aria-label={label}
            title={title}
            value={opacity}
            onChange={set && ((e) => set(Number(e.currentTarget.value)))}
          />
          <span className="config-unit">{opacity.toFixed(2)}</span>
        </div>
        <button
          type="button"
          className="config-input"
          disabled={!set}
          title={`Return ${label.toLowerCase()} to its default.`}
          onClick={set && (() => set(LAYER_OPACITY_DEFAULTS[layerId]))}
        >
          Reset {label.toLowerCase()}
        </button>
      </div>
    </ConfigControlRow>
  );
}
