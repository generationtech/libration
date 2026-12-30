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
  resolvedSlimTopBandSizeMultiplier,
  resolvedTopBandStyle,
  TOP_BAND_HOUR_MARKER_SIZE_MULT_MAX,
  TOP_BAND_HOUR_MARKER_SIZE_MULT_MIN,
  TOP_BAND_STYLES,
  type TopBandStyle,
} from "../../config/appConfig";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { descriptionForChromeTopic } from "./chromeTopicTypes";
import { ConfigControlRow } from "./ConfigControlRow";

const STYLE_LABELS: Record<TopBandStyle, string> = { slim: "Slim", full: "Full" };

const STYLE_HINTS: Record<TopBandStyle, string> = {
  slim: "One ruler on the edge of the map. Midnight shows the date that starts there, and hours are brighter by day.",
  full: "Hour markers, tick marks and zone letters in rows of their own, each with its own styling.",
};

export type TopBandEditorProps = {
  config: LibrationConfigV2;
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

export function TopBandEditor({ config, updateConfig }: TopBandEditorProps) {
  const lay = config.chrome.layout;
  const style = resolvedTopBandStyle(lay);

  return (
    <div data-testid="chrome-editor-top-band">
      <h3 className="config-section__title config-section__title--sub">Top band</h3>
      <p className="config-section__hint">{descriptionForChromeTopic("topBand")}</p>
      <ConfigControlRow label="Style">
        <select
          className="config-input"
          aria-label="Top band style"
          value={style}
          disabled={!updateConfig}
          onChange={(e) => {
            const next = e.currentTarget.value as TopBandStyle;
            updateConfig?.((draft) => {
              draft.chrome.layout.topBandStyle = next;
            });
          }}
        >
          {TOP_BAND_STYLES.map((id) => (
            <option key={id} value={id}>
              {STYLE_LABELS[id]}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      <p className="config-section__hint">{STYLE_HINTS[style]}</p>
      {style === "slim" ? (
        <ConfigControlRow label="Size">
          <input
            type="range"
            className="config-input"
            min={TOP_BAND_HOUR_MARKER_SIZE_MULT_MIN}
            max={TOP_BAND_HOUR_MARKER_SIZE_MULT_MAX}
            step={0.05}
            value={resolvedSlimTopBandSizeMultiplier(lay)}
            disabled={!updateConfig}
            aria-label="Top band size"
            onChange={(e) => {
              const next = Number(e.currentTarget.value);
              updateConfig?.((draft) => {
                draft.chrome.layout.slimTopBandSizeMultiplier = next;
              });
            }}
          />
        </ConfigControlRow>
      ) : (
        <p className="config-section__hint">Its height follows the size set under Hour markers.</p>
      )}
    </div>
  );
}
