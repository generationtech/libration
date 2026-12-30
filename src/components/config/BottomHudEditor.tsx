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

import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
  PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL,
  resolvedBottomTimeStackSizeMultiplier,
  TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS,
  TOP_BAND_HOUR_MARKER_SIZE_MULT_MAX,
  TOP_BAND_HOUR_MARKER_SIZE_MULT_MIN,
} from "../../config/appConfig";
import type { FontAssetId } from "../../typography/fontAssetTypes";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { ConfigControlRow } from "./ConfigControlRow";

export type BottomHudEditorProps = {
  config: LibrationConfigV2;
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

export function BottomHudEditor({ config, updateConfig }: BottomHudEditorProps) {
  const lay = config.chrome.layout;
  const wired = Boolean(updateConfig);

  return (
    <div data-testid="chrome-editor-bottom-hud">
      <h3 className="config-section__title config-section__title--sub">Clock readout</h3>
      <p className="config-section__hint">
        The date and time at the lower left, in the reference city’s time zone.
      </p>
      <ConfigControlRow label="Show clock readout">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          checked={lay.bottomInformationBarVisible}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Show clock readout"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.bottomInformationBarVisible = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Show date">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          data-testid="chrome-bottom-hud-show-date"
          checked={lay.bottomTimeStackShowDate !== false}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Show date in clock readout"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.bottomTimeStackShowDate = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Show time">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          data-testid="chrome-bottom-hud-show-time"
          checked={lay.bottomTimeStackShowTime !== false}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Show time in clock readout"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.bottomTimeStackShowTime = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Show seconds">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          data-testid="chrome-bottom-hud-show-seconds"
          checked={lay.bottomTimeShowSeconds === true}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Show seconds in clock readout"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.bottomTimeShowSeconds = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Announce events">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          data-testid="chrome-bottom-hud-event-notices"
          checked={lay.eventNoticesVisible !== false}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Announce solstices, equinoxes, supermoons, and conjunctions"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.eventNoticesVisible = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <p className="config-section__hint">
        Solstices, equinoxes, supermoons, and conjunctions, above the date from the day before. Eclipses and the Milky
        Way have their own settings under Layers.
      </p>
      <ConfigControlRow label="Text size">
        <input
          type="range"
          className="config-input"
          data-testid="chrome-bottom-stack-size-range"
          min={TOP_BAND_HOUR_MARKER_SIZE_MULT_MIN}
          max={TOP_BAND_HOUR_MARKER_SIZE_MULT_MAX}
          step={0.05}
          value={resolvedBottomTimeStackSizeMultiplier(lay)}
          disabled={!wired}
          aria-label="Clock readout text size"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const v = Number(e.currentTarget.value);
                  if (!Number.isFinite(v)) {
                    return;
                  }
                  updateConfig((draft) => {
                    draft.chrome.layout.bottomTimeStackSizeMultiplier = v;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <ConfigControlRow label="Font">
        <select
          className="config-input"
          data-testid="chrome-bottom-readout-font-select"
          value={lay.bottomReadoutFontAssetId ?? ""}
          disabled={!wired}
          aria-label="Clock readout font"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const v = e.currentTarget.value;
                  updateConfig((draft) => {
                    if (v === "") {
                      delete (draft.chrome.layout as { bottomReadoutFontAssetId?: FontAssetId })
                        .bottomReadoutFontAssetId;
                    } else {
                      draft.chrome.layout.bottomReadoutFontAssetId = v as FontAssetId;
                    }
                  });
                }
              : undefined
          }
        >
          <option value="">Default</option>
          <option value={PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}>
            {PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL}
          </option>
          {TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS.map((id) => {
            const rec = defaultFontAssetRegistry.getById(id);
            return rec ? (
              <option key={id} value={id}>
                {rec.displayName}
              </option>
            ) : null;
          })}
        </select>
      </ConfigControlRow>
    </div>
  );
}
