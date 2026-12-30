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

import { useMemo, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import type { UserPresetsUi } from "../../app/useUserPresets";
import { BUILT_IN_PRESETS, isPresetInUse } from "../../config/builtInPresets";
import {
  CONFIG_PARTS,
  LOOK_PARTS,
  applyParts,
  partLabels,
  type ConfigPartId,
} from "../../config/v2/configParts";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { settingsFileName, writeSettingsFile } from "../../config/v2/settingsFile";
import type { UserPreset } from "../../config/v2/userPresetsPersistence";
import { ConfigControlRow } from "./ConfigControlRow";
import { downloadText } from "./downloadText";

type PresetsSectionProps = {
  config: LibrationConfigV2;
  ui: UserPresetsUi;
};

function PresetItem(props: {
  name: string;
  detail: string;
  inUse: boolean;
  onUse: () => void;
  children?: ReactNode;
}): ReactElement {
  const { name, detail, inUse, onUse, children } = props;
  return (
    <li className="config-preset">
      <div className="config-preset__text">
        <span className="config-preset__name">{name}</span>
        <span className="config-preset__detail">{detail}</span>
      </div>
      <button
        type="button"
        className="config-button"
        aria-label={inUse ? `${name} is in use` : `Use ${name}`}
        disabled={inUse}
        onClick={onUse}
      >
        {inUse ? "In use" : "Use"}
      </button>
      {children}
    </li>
  );
}

function RenameForm(props: {
  name: string;
  onRename: (name: string) => void;
  onCancel: () => void;
}): ReactElement {
  const [name, setName] = useState(props.name);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) {
      props.onRename(name.trim());
    }
  };
  return (
    <form className="config-preset__rename" onSubmit={submit}>
      <input
        type="text"
        className="config-input"
        aria-label={`New name for ${props.name}`}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            props.onCancel();
          }
        }}
      />
      <button type="submit" className="config-button" disabled={!name.trim()}>
        Rename
      </button>
    </form>
  );
}

function SavedPreset(props: {
  preset: UserPreset;
  inUse: boolean;
  ui: UserPresetsUi;
}): ReactElement {
  const { preset, inUse, ui } = props;
  const [renaming, setRenaming] = useState(false);
  return (
    <PresetItem
      name={preset.name}
      detail={partLabels(preset.parts).join(" · ")}
      inUse={inUse}
      onUse={() => ui.useSaved(preset)}
    >
      {renaming ? (
        <RenameForm
          name={preset.name}
          onRename={(name) => {
            ui.rename(preset.id, name);
            setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      ) : (
        <div className="config-preset__actions">
          <button
            type="button"
            className="config-text-button"
            title="Put the current settings into this preset"
            aria-label={`Update ${preset.name}`}
            disabled={inUse}
            onClick={() => ui.update(preset.id)}
          >
            Update
          </button>
          <button
            type="button"
            className="config-text-button"
            aria-label={`Rename ${preset.name}`}
            onClick={() => setRenaming(true)}
          >
            Rename
          </button>
          <button
            type="button"
            className="config-text-button"
            aria-label={`Save ${preset.name} to a file`}
            onClick={() =>
              downloadText(
                settingsFileName(preset.name),
                writeSettingsFile({ presets: [preset] }, Date.now()),
              )
            }
          >
            Save to a file
          </button>
          <button
            type="button"
            className="config-text-button"
            aria-label={`Delete ${preset.name}`}
            onClick={() => ui.remove(preset.id)}
          >
            Delete
          </button>
        </div>
      )}
    </PresetItem>
  );
}

function SavePresetForm({ ui }: { ui: UserPresetsUi }): ReactElement {
  const [name, setName] = useState("");
  const [parts, setParts] = useState<readonly ConfigPartId[]>(LOOK_PARTS);
  const ready = name.trim() !== "" && parts.length > 0;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) {
      ui.save(name.trim(), parts);
      setName("");
    }
  };
  return (
    <form onSubmit={submit}>
      <h3 className="config-section__title config-section__title--sub">Save current settings</h3>
      <ConfigControlRow label="Keep">
        <div className="config-choices">
          {CONFIG_PARTS.map(({ id, label }) => (
            <label key={id} className="config-choice">
              {label}
              <input
                type="checkbox"
                className="config-input config-input--checkbox"
                aria-label={`Keep ${label}`}
                checked={parts.includes(id)}
                onChange={(e) =>
                  setParts(
                    e.currentTarget.checked
                      ? [...parts, id]
                      : parts.filter((other) => other !== id),
                  )
                }
              />
            </label>
          ))}
        </div>
      </ConfigControlRow>
      <ConfigControlRow label="Name">
        <div className="config-preset-save">
          <input
            type="text"
            className="config-input"
            value={name}
            aria-label="New preset name"
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="config-button config-button--primary" disabled={!ready}>
            Save
          </button>
        </div>
      </ConfigControlRow>
    </form>
  );
}

export function PresetsSection({ config, ui }: PresetsSectionProps): ReactElement {
  const builtInUse = useMemo(
    () => BUILT_IN_PRESETS.map(({ apply }) => isPresetInUse(config, apply)),
    [config],
  );
  const savedInUse = useMemo(
    () => ui.presets.map((p) => isPresetInUse(config, (draft) => applyParts(draft, p))),
    [config, ui.presets],
  );
  return (
    <>
      <section className="config-section" aria-labelledby="config-presets-heading">
        <h2 id="config-presets-heading" className="config-section__title">
          Presets
        </h2>
        <p className="config-section__hint">
          Each changes only what it names, so they can be combined. Where two change the same thing,
          the last one wins.
        </p>
        <ul className="config-presets" aria-label="Presets that come with Libration">
          {BUILT_IN_PRESETS.map(({ id, name, description, apply }, i) => (
            <PresetItem
              key={id}
              name={name}
              detail={description}
              inUse={builtInUse[i]!}
              onUse={() => ui.use(apply)}
            />
          ))}
        </ul>
      </section>
      <section className="config-section" aria-labelledby="config-your-presets-heading">
        <h2 id="config-your-presets-heading" className="config-section__title">
          Your presets
        </h2>
        {ui.presets.length === 0 ? (
          <p className="config-section__hint">None yet.</p>
        ) : (
          <ul className="config-presets" aria-label="Your presets">
            {ui.presets.map((preset, i) => (
              <SavedPreset key={preset.id} preset={preset} inUse={savedInUse[i]!} ui={ui} />
            ))}
          </ul>
        )}
        <div role="status">
          {ui.lastLoss === null ? null : (
            <p className="config-section__hint">
              {ui.lastLoss}{" "}
              <button type="button" className="config-text-button" onClick={ui.restore}>
                Put it back
              </button>
            </p>
          )}
          {ui.stored ? null : (
            <p className="config-section__hint">
              This browser did not store your presets. They will be gone after a reload.
            </p>
          )}
        </div>
        <SavePresetForm ui={ui} />
      </section>
    </>
  );
}
