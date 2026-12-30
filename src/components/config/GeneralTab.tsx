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
  PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
  PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL,
  TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS,
} from "../../config/appConfig";
import type { UserPresetsUi } from "../../app/useUserPresets";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import type { FontAssetId } from "../../typography/fontAssetTypes";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { ConfigControlRow } from "./ConfigControlRow";
import { PresetsSection } from "./PresetsSection";
import { SettingsFileSection } from "./SettingsFileSection";

export type GeneralTabProps = {
  config: LibrationConfigV2;
  /** When set, the fonts can be edited. */
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
  userPresetsUi?: UserPresetsUi;
  onShowWelcome?: () => void;
};

const FONT_OPTIONS = TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS.flatMap((id) => {
  const font = defaultFontAssetRegistry.getById(id);
  return font ? [{ id, label: font.displayName }] : [];
});

export function GeneralTab({ config, updateConfig, userPresetsUi, onShowWelcome }: GeneralTabProps) {
  const { layout } = config.chrome;
  return (
    <div className="config-tab-stack">
      {userPresetsUi ? <PresetsSection config={config} ui={userPresetsUi} /> : null}
      {userPresetsUi ? <SettingsFileSection config={config} ui={userPresetsUi} /> : null}

      <section className="config-section" aria-labelledby="config-text-heading">
        <h2 id="config-text-heading" className="config-section__title">
          Text
        </h2>
        <ConfigControlRow label="Main font">
          <select
            className="config-input"
            data-testid="general-global-text-font-select"
            disabled={!updateConfig}
            aria-label="Main font for the instrument, map labels, and this panel"
            value={layout.defaultTextFontAssetId ?? PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}
            onChange={
              updateConfig &&
              ((e) => {
                const id = e.currentTarget.value as FontAssetId;
                updateConfig((draft) => {
                  if (id === PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID) {
                    delete draft.chrome.layout.defaultTextFontAssetId;
                  } else {
                    draft.chrome.layout.defaultTextFontAssetId = id;
                  }
                });
              })
            }
          >
            <option value={PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}>
              {PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL}
            </option>
            {FONT_OPTIONS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </ConfigControlRow>
        <ConfigControlRow label="Font of this panel">
          <select
            className="config-input"
            data-testid="config-shell-panel-font-select"
            disabled={!updateConfig}
            aria-label="Font for configuration panel text"
            value={layout.configUiFontAssetId ?? ""}
            onChange={
              updateConfig &&
              ((e) => {
                const id = e.currentTarget.value;
                updateConfig((draft) => {
                  if (id === "") {
                    delete draft.chrome.layout.configUiFontAssetId;
                  } else {
                    draft.chrome.layout.configUiFontAssetId = id as FontAssetId;
                  }
                });
              })
            }
          >
            <option value="">Same as main font</option>
            <option value={PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}>
              {PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL}
            </option>
            {FONT_OPTIONS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </ConfigControlRow>
      </section>

      {onShowWelcome ? (
        <section className="config-section" aria-labelledby="config-welcome-heading">
          <h2 id="config-welcome-heading" className="config-section__title">
            Welcome
          </h2>
          <ConfigControlRow label="First-visit welcome">
            <button type="button" className="config-button" onClick={onShowWelcome}>
              Show it again
            </button>
          </ConfigControlRow>
        </section>
      ) : null}
    </div>
  );
}
