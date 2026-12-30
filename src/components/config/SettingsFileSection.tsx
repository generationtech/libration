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

import { useRef, useState, type ReactElement } from "react";
import type { UserPresetsUi } from "../../app/useUserPresets";
import { applyParts } from "../../config/v2/configParts";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  MAX_SETTINGS_FILE_BYTES,
  readSettingsFile,
  settingsFileName,
  writeSettingsFile,
  type SettingsFile,
} from "../../config/v2/settingsFile";
import { ConfigControlRow } from "./ConfigControlRow";
import { downloadText } from "./downloadText";

type SettingsFileSectionProps = {
  config: LibrationConfigV2;
  ui: UserPresetsUi;
};

type Opened = { name: string; file: SettingsFile };

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });

function localDate(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function presetCount(n: number): string {
  return n === 1 ? "1 preset" : `${n} presets`;
}

export function SettingsFileSection({ config, ui }: SettingsFileSectionProps): ReactElement {
  const picker = useRef<HTMLInputElement | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const open = async (chosen: File) => {
    setOpened(null);
    if (chosen.size > MAX_SETTINGS_FILE_BYTES) {
      setMessage("This file is too large to be settings.");
      return;
    }
    let text: string;
    try {
      text = await chosen.text();
    } catch {
      setMessage("The browser could not read this file.");
      return;
    }
    const result = readSettingsFile(text);
    if (result.ok) {
      setOpened({ name: chosen.name, file: result.file });
      setMessage(null);
    } else {
      setMessage(result.problem);
    }
  };

  const { current = null, presets = [], savedAtMs = null } = opened?.file ?? {};
  return (
    <section className="config-section" aria-labelledby="config-files-heading">
      <h2 id="config-files-heading" className="config-section__title">
        Files
      </h2>
      <p className="config-section__hint">
        A file holds your current settings, with your pins and city, and your presets. Open it in
        another browser, or keep it as a backup.
      </p>
      <div className="config-button-row">
        <button
          type="button"
          className="config-button"
          onClick={() => {
            const nowMs = Date.now();
            downloadText(
              settingsFileName(`settings ${localDate(nowMs)}`),
              writeSettingsFile({ config, presets: ui.presets }, nowMs),
            );
          }}
        >
          Save to a file
        </button>
        <button type="button" className="config-button" onClick={() => picker.current?.click()}>
          Open a file
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          aria-label="Settings file"
          hidden
          onChange={(e) => {
            const chosen = e.currentTarget.files?.[0];
            // Lets the same file be chosen again.
            e.currentTarget.value = "";
            if (chosen) {
              void open(chosen);
            }
          }}
        />
      </div>
      {opened ? (
        <div className="config-opened-file">
          <h3 className="config-section__title config-section__title--sub">{opened.name}</h3>
          {savedAtMs === null ? null : (
            <p className="config-section__hint">Saved {DATE_FORMAT.format(savedAtMs)}</p>
          )}
          {current ? (
            <ConfigControlRow label="Settings">
              <button
                type="button"
                className="config-button"
                onClick={() => {
                  ui.use((draft) => applyParts(draft, current));
                  setMessage("The settings from this file are in use.");
                }}
              >
                Use these settings
              </button>
            </ConfigControlRow>
          ) : null}
          {presets.length > 0 ? (
            <ConfigControlRow label={presets.map(({ name }) => name).join(", ")}>
              <button
                type="button"
                className="config-button"
                onClick={() => {
                  const added = ui.add(presets);
                  setMessage(
                    added === 0
                      ? "You already have every preset in this file."
                      : `${presetCount(added)} added to yours.`,
                  );
                }}
              >
                Add {presetCount(presets.length)}
              </button>
            </ConfigControlRow>
          ) : null}
        </div>
      ) : null}
      <p className="config-section__hint" role="status">
        {message}
      </p>
    </section>
  );
}
