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
  DEFAULT_TIMEZONE_LETTER_ROW_CELL_BACKGROUND_COLOR_EVEN,
  DEFAULT_TIMEZONE_LETTER_ROW_CELL_BACKGROUND_COLOR_ODD,
  DEFAULT_TIMEZONE_LETTER_ROW_LETTER_FOREGROUND_COLOR,
  PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
  PRODUCT_TEXT_RENDERER_DEFAULT_SELECT_LABEL,
  TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS,
} from "../../config/appConfig";
import type { FontAssetId } from "../../typography/fontAssetTypes";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import { resolveEffectiveTimezoneLetterRowArea } from "../../config/topBandTimezoneLetterRowResolver";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { descriptionForChromeTopic } from "./chromeTopicTypes";
import { ConfigControlRow } from "./ConfigControlRow";
import { FullTopBandOnly } from "./FullTopBandOnly";

export type NatoTimezoneEditorProps = {
  config: LibrationConfigV2;
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
};

export function NatoTimezoneEditor({ config, updateConfig }: NatoTimezoneEditorProps) {
  const lay = config.chrome.layout;
  const wired = Boolean(updateConfig);
  const effectiveTzLetterRow = resolveEffectiveTimezoneLetterRowArea(lay);

  return (
    <div data-testid="chrome-editor-nato-timezone">
      <h3 className="config-section__title config-section__title--sub">Zone letters</h3>
      <p className="config-section__hint">{descriptionForChromeTopic("natoTimezone")}</p>
      <p className="config-section__hint">
        Each letter covers 15° of longitude. The highlighted one is at the reference meridian.
      </p>
      <ConfigControlRow label="Show zone letters">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          checked={lay.timezoneLetterRowVisible}
          readOnly={!wired}
          disabled={!wired}
          tabIndex={wired ? 0 : -1}
          aria-label="Show zone letters"
          onChange={
            wired && updateConfig
              ? (e) => {
                  const checked = e.currentTarget.checked;
                  updateConfig((draft) => {
                    draft.chrome.layout.timezoneLetterRowVisible = checked;
                  });
                }
              : undefined
          }
        />
      </ConfigControlRow>
      <FullTopBandOnly layout={lay}>
      <fieldset className="config-fieldset config-fieldset--plain">
        <legend className="config-fieldset__legend">Appearance</legend>
        <ConfigControlRow label="Zone letter font">
          <select
            className="config-input"
            value={lay.timezoneLetterRowFontAssetId ?? ""}
            disabled={!wired}
            aria-label="Zone letter font"
            data-testid="nato-timezone-letter-font-select"
            onChange={
              wired && updateConfig
                ? (e) => {
                    const v = e.currentTarget.value;
                    updateConfig((draft) => {
                      if (v === "") {
                        delete (draft.chrome.layout as { timezoneLetterRowFontAssetId?: string })
                          .timezoneLetterRowFontAssetId;
                      } else {
                        draft.chrome.layout.timezoneLetterRowFontAssetId = v as FontAssetId;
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
        <ConfigControlRow label="Background, even columns">
          <input
            type="color"
            className="config-input"
            aria-label="Zone letter background, even columns"
            title={
              lay.timezoneLetterRowCellBackgroundColorEven === undefined
                ? "Using the default color — pick to change it"
                : "Background of every even column"
            }
            value={
              lay.timezoneLetterRowCellBackgroundColorEven ?? DEFAULT_TIMEZONE_LETTER_ROW_CELL_BACKGROUND_COLOR_EVEN
            }
            disabled={!wired}
            onChange={
              wired && updateConfig
                ? (e) => {
                    updateConfig((draft) => {
                      draft.chrome.layout.timezoneLetterRowCellBackgroundColorEven = e.currentTarget.value;
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default background for even columns"
            disabled={!wired || lay.timezoneLetterRowCellBackgroundColorEven === undefined}
            onClick={
              wired && updateConfig
                ? () => {
                    updateConfig((draft) => {
                      delete (draft.chrome.layout as { timezoneLetterRowCellBackgroundColorEven?: string })
                        .timezoneLetterRowCellBackgroundColorEven;
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Background, odd columns">
          <input
            type="color"
            className="config-input"
            aria-label="Zone letter background, odd columns"
            title={
              lay.timezoneLetterRowCellBackgroundColorOdd === undefined
                ? "Using the default color — pick to change it"
                : "Background of every odd column"
            }
            value={
              lay.timezoneLetterRowCellBackgroundColorOdd ?? DEFAULT_TIMEZONE_LETTER_ROW_CELL_BACKGROUND_COLOR_ODD
            }
            disabled={!wired}
            onChange={
              wired && updateConfig
                ? (e) => {
                    updateConfig((draft) => {
                      draft.chrome.layout.timezoneLetterRowCellBackgroundColorOdd = e.currentTarget.value;
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the default background for odd columns"
            disabled={!wired || lay.timezoneLetterRowCellBackgroundColorOdd === undefined}
            onClick={
              wired && updateConfig
                ? () => {
                    updateConfig((draft) => {
                      delete (draft.chrome.layout as { timezoneLetterRowCellBackgroundColorOdd?: string })
                        .timezoneLetterRowCellBackgroundColorOdd;
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Highlight color">
          <input
            type="color"
            className="config-input"
            aria-label="Zone letter highlight color"
            title={
              lay.timezoneLetterRowActiveCellBackgroundColor === undefined
                ? "Automatic, from the backgrounds above — pick to change it"
                : "Background of the highlighted cell"
            }
            value={
              lay.timezoneLetterRowActiveCellBackgroundColor ??
              effectiveTzLetterRow.effectiveBackgroundColorActive
            }
            disabled={!wired}
            onChange={
              wired && updateConfig
                ? (e) => {
                    updateConfig((draft) => {
                      draft.chrome.layout.timezoneLetterRowActiveCellBackgroundColor = e.currentTarget.value;
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the automatic highlight color"
            disabled={!wired || lay.timezoneLetterRowActiveCellBackgroundColor === undefined}
            onClick={
              wired && updateConfig
                ? () => {
                    updateConfig((draft) => {
                      delete (draft.chrome.layout as { timezoneLetterRowActiveCellBackgroundColor?: string })
                        .timezoneLetterRowActiveCellBackgroundColor;
                    });
                  }
                : undefined
            }
          >
            Default
          </button>
        </ConfigControlRow>
        <ConfigControlRow label="Zone letter color">
          <input
            type="color"
            className="config-input"
            aria-label="Zone letter color"
            title={
              lay.timezoneLetterRowLetterForegroundColor === undefined
                ? "Automatic, for contrast with the background — pick to change it"
                : "Color of the zone letters"
            }
            value={
              lay.timezoneLetterRowLetterForegroundColor ?? DEFAULT_TIMEZONE_LETTER_ROW_LETTER_FOREGROUND_COLOR
            }
            disabled={!wired}
            onChange={
              wired && updateConfig
                ? (e) => {
                    updateConfig((draft) => {
                      draft.chrome.layout.timezoneLetterRowLetterForegroundColor = e.currentTarget.value;
                    });
                  }
                : undefined
            }
          />
          <button
            type="button"
            className="config-input"
            aria-label="Use the automatic letter color"
            disabled={!wired || lay.timezoneLetterRowLetterForegroundColor === undefined}
            onClick={
              wired && updateConfig
                ? () => {
                    updateConfig((draft) => {
                      delete (draft.chrome.layout as { timezoneLetterRowLetterForegroundColor?: string })
                        .timezoneLetterRowLetterForegroundColor;
                    });
                  }
                : undefined
            }
          >
            Automatic
          </button>
        </ConfigControlRow>
      </fieldset>
      </FullTopBandOnly>
    </div>
  );
}
