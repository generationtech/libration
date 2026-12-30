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

import { useState } from "react";
import {
  PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
  PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL,
  TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS,
} from "../../config/appConfig";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import type { FontAssetId } from "../../typography/fontAssetTypes";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { ConfigControlRow } from "./ConfigControlRow";
import { FactoryLookSection, type FactoryLookUiProps } from "./FactoryLookSection";
import type { UserPresetsUiProps } from "./userPresetsPanelTypes";

export type GeneralTabProps = {
  config: LibrationConfigV2;
  /** When set, panel font override can be edited. */
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
  userPresetsUi?: UserPresetsUiProps;
  factoryLookUi?: FactoryLookUiProps;
};

export function GeneralTab({
  config,
  updateConfig,
  userPresetsUi,
  factoryLookUi,
}: GeneralTabProps) {
  const [newPresetName, setNewPresetName] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const wired = Boolean(updateConfig);
  const lay = config.chrome.layout;

  return (
    <div className="config-tab-stack">
      <section className="config-section" aria-labelledby="config-meta-heading">
        <h2 id="config-meta-heading" className="config-section__title">
          About this configuration
        </h2>
        <ConfigControlRow label="Format version">
          <input
            type="text"
            className="config-input"
            readOnly
            disabled
            value={String(config.meta.schemaVersion)}
            aria-label="Format version"
          />
        </ConfigControlRow>
      </section>

      <section
        className="config-section"
        aria-labelledby="config-global-product-defaults-heading"
      >
        <h2 id="config-global-product-defaults-heading" className="config-section__title">
          Text
        </h2>
        <ConfigControlRow label="Main font">
          <select
            className="config-input"
            data-testid="general-global-text-font-select"
            disabled={!wired}
            aria-label="Main font for the instrument, map labels, and this panel"
            value={lay.defaultTextFontAssetId ?? PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID}
            onChange={
              wired && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value as FontAssetId;
                    updateConfig((draft) => {
                      if (v === PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID) {
                        delete (draft.chrome.layout as { defaultTextFontAssetId?: FontAssetId })
                          .defaultTextFontAssetId;
                      } else {
                        draft.chrome.layout.defaultTextFontAssetId = v;
                      }
                    });
                  }
                : undefined
            }
          >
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
      </section>

      <section
        className="config-section"
        aria-labelledby="config-panel-typography-heading"
      >
        <h2 id="config-panel-typography-heading" className="config-section__title">
          Configuration panel
        </h2>
        <p className="config-section__hint">
          For the text in this panel only. The default is the main font above.
        </p>
        <ConfigControlRow label="Panel font">
          <select
            className="config-input"
            data-testid="config-shell-panel-font-select"
            value={lay.configUiFontAssetId ?? ""}
            disabled={!wired}
            aria-label="Font for configuration panel text"
            onChange={
              wired && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    updateConfig((draft) => {
                      if (v === "") {
                        delete (draft.chrome.layout as { configUiFontAssetId?: FontAssetId }).configUiFontAssetId;
                      } else {
                        draft.chrome.layout.configUiFontAssetId = v as FontAssetId;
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
      </section>

      {userPresetsUi ? (
        <section
          className="config-section"
          aria-labelledby="config-user-presets-heading"
        >
          <h2 id="config-user-presets-heading" className="config-section__title">
            Saved configurations
          </h2>
          {userPresetsUi.activePresetId !== null && userPresetsUi.isDirtyFromPreset ? (
            <p className="config-section__hint" role="status">
              You have made changes since loading this configuration.
            </p>
          ) : null}
          <div className="config-user-presets-save">
            <ConfigControlRow label="Save current configuration">
              <div className="config-user-presets-save__row">
                <input
                  type="text"
                  className="config-input"
                  value={newPresetName}
                  onChange={(e) => {
                    setNewPresetName(e.target.value);
                    setSaveError(null);
                  }}
                  placeholder="Name"
                  aria-label="New configuration name"
                />
                <button
                  type="button"
                  className="config-button config-button--primary"
                  onClick={() => {
                    const r = userPresetsUi.onSaveCurrentAsPreset(newPresetName);
                    if (r.ok) {
                      setNewPresetName("");
                      setSaveError(null);
                    } else if (r.reason === "empty-name") {
                      setSaveError("Enter a name to save.");
                    } else {
                      setSaveError("There is nothing to save yet.");
                    }
                  }}
                >
                  Save
                </button>
              </div>
            </ConfigControlRow>
            {saveError ? (
              <p className="config-user-presets__error" role="alert">
                {saveError}
              </p>
            ) : null}
          </div>
          {userPresetsUi.presets.length === 0 ? (
            <p className="config-section__hint">No saved configurations yet.</p>
          ) : (
            <ul className="config-user-presets-list" aria-label="Saved configurations">
              {userPresetsUi.presets.map((p) => {
                const isActive = userPresetsUi.activePresetId === p.id;
                return (
                  <li key={p.id} className="config-user-presets-list__item">
                    <span className="config-user-presets-list__name">
                      {p.name}
                      {isActive ? (
                        <span className="config-user-presets-list__badge"> Active</span>
                      ) : null}
                    </span>
                    <div className="config-user-presets-list__actions">
                      <button
                        type="button"
                        className="config-button"
                        onClick={() => {
                          userPresetsUi.onLoadPreset(p.id);
                        }}
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        className="config-button"
                        onClick={() => {
                          const next = window.prompt("Rename configuration", p.name);
                          if (next === null) {
                            return;
                          }
                          if (!userPresetsUi.onRenamePreset(p.id, next)) {
                            window.alert("Enter a name.");
                          }
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="config-button config-button--danger"
                        onClick={() => {
                          userPresetsUi.onDeletePreset(p.id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {factoryLookUi ? <FactoryLookSection config={config} {...factoryLookUi} /> : null}
    </div>
  );
}
