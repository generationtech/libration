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

import { useState, type ReactElement, type ReactNode } from "react";
import type { TopBandTimeMode } from "../../config/appConfig";
import { BUILT_IN_PRESETS, isPresetInUse } from "../../config/builtInPresets";
import { applyTopBandModeToLibrationDraft } from "../../config/chromeDisplayTimeCommit";
import {
  applyStartingPlace,
  deviceTimeZone,
  startingPlaceInUse,
  startingPlaces,
} from "../../config/startingPlace";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import "./Welcome.css";

const HOURS: readonly { mode: TopBandTimeMode; label: string }[] = [
  { mode: "local12", label: "12-hour" },
  { mode: "local24", label: "24-hour" },
];

const KEYS: readonly { key: string; does: string }[] = [
  { key: "C", does: "settings" },
  { key: "/", does: "find a setting" },
  { key: "T", does: "timeline" },
  { key: "E", does: "events" },
];

function Choice(props: { chosen: boolean; onChoose: () => void; children: ReactNode }): ReactElement {
  return (
    <button
      type="button"
      className="welcome__choice"
      aria-pressed={props.chosen}
      onClick={props.onChoose}
    >
      {props.children}
    </button>
  );
}

/** Sets the few things that depend on the person, over the working map. Each choice applies at once. */
export function Welcome(props: {
  config: LibrationConfigV2;
  updateConfig: (updater: (draft: LibrationConfigV2) => void) => void;
  isIdle: boolean;
  onClose: () => void;
  onShowCredits: () => void;
}): ReactElement {
  const { config, updateConfig, onClose } = props;
  const [timeZone] = useState(deviceTimeZone);
  const [nowMs] = useState(() => Date.now());
  const { displayTime } = config.chrome;
  const placeId = startingPlaceInUse(displayTime, timeZone, nowMs);
  const places = startingPlaces(timeZone);
  const isListed = places.some(({ id }) => id === placeId);
  return (
    <section
      className={`side-panel welcome${props.isIdle ? " welcome--idle" : ""}`}
      data-testid="welcome"
      aria-label="Welcome to Libration"
    >
      <header className="side-panel__header">
        <h2 className="side-panel__title">Welcome to Libration</h2>
        <button type="button" className="side-panel__close" onClick={onClose}>
          Done
        </button>
      </header>
      <p className="welcome__intro">The time and the sky all around the Earth, as they are now.</p>

      <label className="welcome__row">
        <span className="welcome__label">Your place</span>
        <select
          className="scene-toolbar__select welcome__select"
          value={isListed ? placeId! : ""}
          onChange={(event) => {
            const id = event.currentTarget.value;
            updateConfig((draft) => applyStartingPlace(draft, id, timeZone, nowMs));
          }}
        >
          {isListed ? null : (
            <option value="" disabled>
              Set in the settings
            </option>
          )}
          {places.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <div className="welcome__row" role="group" aria-label="Hours">
        <span className="welcome__label">Hours</span>
        <span className="welcome__pair">
          {HOURS.map(({ mode, label }) => (
            <Choice
              key={mode}
              chosen={displayTime.topBandMode === mode}
              onChoose={() => updateConfig((draft) => applyTopBandModeToLibrationDraft(draft, mode))}
            >
              {label}
            </Choice>
          ))}
        </span>
      </div>

      <h3 className="welcome__label welcome__heading">Start with</h3>
      <div className="welcome__presets" role="group" aria-label="Start with">
        {BUILT_IN_PRESETS.map(({ id, name, description, apply }) => (
          <Choice key={id} chosen={isPresetInUse(config, apply)} onChoose={() => updateConfig(apply)}>
            <span>{name}</span>
            <span className="welcome__detail">{description}</span>
          </Choice>
        ))}
      </div>

      <p className="welcome__intro">
        Drag the map to move it, scroll or pinch to come closer, and click a place for its time and
        its sky.
      </p>
      <p className="welcome__keys">
        {KEYS.map(({ key, does }) => (
          <span key={key}>
            <kbd>{key}</kbd> {does}
          </span>
        ))}
      </p>
      <p className="welcome__intro">
        Made with data from OpenStreetMap, NASA, NOAA, and{" "}
        <button type="button" className="welcome__link" onClick={props.onShowCredits}>
          many others
        </button>
        .
      </p>
    </section>
  );
}
