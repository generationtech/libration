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
import type { AlertsUi } from "../../app/useAlerts";
import {
  ALERT_AURORA_CHANCES,
  ALERT_MAGNITUDES,
  ALERT_NEAR_KM,
  ALERT_SHOW_MINUTES,
  type AlertSettings,
} from "../../config/alertSettings";
import { ConfigControlRow } from "./ConfigControlRow";
import { clockText, minuteOf, minutesText } from "./timeFields";

function Check(props: {
  label: string;
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}): ReactElement {
  return (
    <ConfigControlRow label={props.label}>
      <input
        type="checkbox"
        className="config-input config-input--checkbox"
        aria-label={props.name}
        checked={props.checked}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />
    </ConfigControlRow>
  );
}

function Choice(props: {
  label: string;
  name: string;
  value: number;
  choices: readonly number[];
  text: (choice: number) => string;
  onChange: (choice: number) => void;
}): ReactElement {
  return (
    <ConfigControlRow label={props.label}>
      <select
        className="config-input"
        aria-label={props.name}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.currentTarget.value))}
      >
        {props.choices.map((choice) => (
          <option key={choice} value={choice}>
            {props.text(choice)}
          </option>
        ))}
      </select>
    </ConfigControlRow>
  );
}

function QuietTime(props: {
  label: string;
  name: string;
  minute: number;
  onChange: (minute: number) => void;
}): ReactElement {
  return (
    <ConfigControlRow label={props.label}>
      <input
        type="time"
        className="config-input"
        aria-label={props.name}
        value={clockText(props.minute)}
        onChange={(e) => {
          const minute = minuteOf(e.currentTarget.value);
          if (minute !== null) props.onChange(minute);
        }}
      />
    </ConfigControlRow>
  );
}

export function AlertsSection({ ui }: { ui: AlertsUi }): ReactElement {
  const { settings } = ui;
  const { earthquakes, eruptions, storms, aurora, iss, where, quiet, sound } = settings;
  const change = (part: Partial<AlertSettings>): void => ui.change({ ...settings, ...part });
  const places = ui.places().map(({ name }) => name);
  const isAnyOn = earthquakes.on || eruptions.on || storms.on || aurora.on || iss.on;
  const canBeEverywhere = earthquakes.on || eruptions.on;
  const usesNear = storms.on || (canBeEverywhere && where === "near");
  return (
    <section className="config-section" aria-labelledby="config-alerts-heading">
      <h2 id="config-alerts-heading" className="config-section__title">
        Alerts
      </h2>
      <p className="config-section__hint">
        A notice on the map when something happens, for this screen only. It may come late or not at
        all, so never rely on it for your safety.
      </p>
      <Check
        label="Strong earthquakes"
        name="Alert for strong earthquakes"
        checked={earthquakes.on}
        onChange={(on) => change({ earthquakes: { ...earthquakes, on } })}
      />
      {earthquakes.on ? (
        <Choice
          label="From magnitude"
          name="Alert for earthquakes from magnitude"
          value={earthquakes.fromMagnitude}
          choices={ALERT_MAGNITUDES}
          text={String}
          onChange={(fromMagnitude) => change({ earthquakes: { ...earthquakes, fromMagnitude } })}
        />
      ) : null}
      <Check
        label="New eruptions"
        name="Alert for new eruptions"
        checked={eruptions.on}
        onChange={(on) => change({ eruptions: { on } })}
      />
      {canBeEverywhere ? (
        <ConfigControlRow label="Earthquakes and eruptions">
          <select
            className="config-input"
            aria-label="Where earthquakes and eruptions count"
            value={where}
            onChange={(e) => change({ where: e.currentTarget.value as AlertSettings["where"] })}
          >
            <option value="everywhere">Everywhere</option>
            <option value="near">Near my places</option>
          </select>
        </ConfigControlRow>
      ) : null}
      <Check
        label="Storms near my places"
        name="Alert for storms near my places"
        checked={storms.on}
        onChange={(on) => change({ storms: { on } })}
      />
      {usesNear ? (
        <Choice
          label="Near means within"
          name="How far is near"
          value={settings.nearKm}
          choices={ALERT_NEAR_KM}
          text={(km) => `${km.toLocaleString("en-US")} km`}
          onChange={(nearKm) => change({ nearKm })}
        />
      ) : null}
      <Check
        label="Aurora over my places"
        name="Alert for an aurora over my places"
        checked={aurora.on}
        onChange={(on) => change({ aurora: { ...aurora, on } })}
      />
      {aurora.on ? (
        <Choice
          label="From a chance of"
          name="Alert for an aurora from a chance of"
          value={aurora.fromChance}
          choices={ALERT_AURORA_CHANCES}
          text={(chance) => `${chance} %`}
          onChange={(fromChance) => change({ aurora: { ...aurora, fromChance } })}
        />
      ) : null}
      <Check
        label="The ISS over my places"
        name="Alert when the ISS can be seen from my places"
        checked={iss.on}
        onChange={(on) => change({ iss: { on } })}
      />
      <p className="config-section__hint">
        {places.length === 0
          ? "You have no places yet. Choose a reference city, or add a pin of your own."
          : `Your places: ${places.join(", ")}. They are your reference city and your own pins.`}
      </p>
      {isAnyOn ? (
        <>
          <Choice
            label="Show a notice for"
            name="How long a notice is shown"
            value={settings.showMinutes}
            choices={ALERT_SHOW_MINUTES}
            text={minutesText}
            onChange={(showMinutes) => change({ showMinutes })}
          />
          <Check
            label="Sound"
            name="Alerts with a sound"
            checked={sound}
            onChange={(on) => change({ sound: on })}
          />
        </>
      ) : null}
      {isAnyOn && sound ? (
        <>
          <Check
            label="Quiet hours"
            name="No sound in quiet hours"
            checked={quiet.on}
            onChange={(on) => change({ quiet: { ...quiet, on } })}
          />
          {quiet.on ? (
            <>
              <QuietTime
                label="Quiet from"
                name="Quiet hours start"
                minute={quiet.fromMinute}
                onChange={(fromMinute) => change({ quiet: { ...quiet, fromMinute } })}
              />
              <QuietTime
                label="Quiet until"
                name="Quiet hours end"
                minute={quiet.toMinute}
                onChange={(toMinute) => change({ quiet: { ...quiet, toMinute } })}
              />
            </>
          ) : null}
          <div className="config-button-row">
            <button type="button" className="config-button" onClick={ui.playSound}>
              Try the sound
            </button>
          </div>
          <p className="config-section__hint">
            After the page has loaded, most browsers stay silent until someone clicks on it once.
          </p>
        </>
      ) : null}
    </section>
  );
}
