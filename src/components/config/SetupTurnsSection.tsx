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
import type { SetupTurnsUi } from "../../app/useSetupTurns";
import { addTurn, TURN_MINUTES, type SetupTurn, type SetupTurns } from "../../config/setupTurns";
import { ConfigControlRow } from "./ConfigControlRow";

function minutesText(minutes: number): string {
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  return minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
}

/** As a time field has it: 07:00. */
function clockText(minute: number): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${two(Math.floor(minute / 60))}:${two(minute % 60)}`;
}

function minuteOf(clock: string): number | null {
  const [, hours, minutes] = /^(\d\d):(\d\d)/.exec(clock) ?? [];
  return hours === undefined ? null : Number(hours) * 60 + Number(minutes);
}

function TurnItem(props: {
  turn: SetupTurn;
  name: string | null;
  isShown: boolean;
  isFirst: boolean;
  byTimeOfDay: boolean;
  onStart: (fromMinute: number) => void;
  onMoveUp: () => void;
  onRemove: () => void;
}): ReactElement {
  const { turn, name, isShown, isFirst, byTimeOfDay } = props;
  const label = name ?? "A preset that was deleted";
  return (
    <li className="config-preset">
      <div className="config-preset__text">
        <span className="config-preset__name">{label}</span>
        {isShown ? <span className="config-preset__detail">Shown now</span> : null}
      </div>
      {byTimeOfDay ? (
        <input
          type="time"
          className="config-input"
          aria-label={`Start of ${label}`}
          value={clockText(turn.fromMinute)}
          onChange={(e) => {
            const minute = minuteOf(e.currentTarget.value);
            if (minute !== null) props.onStart(minute);
          }}
        />
      ) : null}
      <div className="config-preset__actions">
        {byTimeOfDay || isFirst ? null : (
          <button
            type="button"
            className="config-text-button"
            aria-label={`Show ${label} earlier`}
            onClick={props.onMoveUp}
          >
            Move up
          </button>
        )}
        <button
          type="button"
          className="config-text-button"
          aria-label={`Take ${label} off the list`}
          onClick={props.onRemove}
        >
          Remove
        </button>
      </div>
    </li>
  );
}

export function SetupTurnsSection({ ui }: { ui: SetupTurnsUi }): ReactElement {
  const { settings, shownIndex, setups } = ui;
  const { on, by, everyMinutes, turns } = settings;
  const change = (part: Partial<SetupTurns>): void => ui.change({ ...settings, ...part });
  const byTimeOfDay = by === "timeOfDay";
  const inOrder = turns.map((turn, index) => ({ turn, index }));
  if (byTimeOfDay) inOrder.sort((a, b) => a.turn.fromMinute - b.turn.fromMinute);
  return (
    <section className="config-section" aria-labelledby="config-turns-heading">
      <h2 id="config-turns-heading" className="config-section__title">
        Setups that take turns
      </h2>
      <p className="config-section__hint">
        For a screen that nobody touches: one setup after another, by itself. Your own settings stay
        as they are underneath. Nothing changes while this panel is open.
      </p>
      <ConfigControlRow label="Take turns">
        <input
          type="checkbox"
          className="config-input config-input--checkbox"
          aria-label="Setups take turns"
          checked={on}
          onChange={(e) => change({ on: e.currentTarget.checked })}
        />
      </ConfigControlRow>
      <ConfigControlRow label="Change">
        <select
          className="config-input"
          aria-label="When setups change"
          value={by}
          onChange={(e) => change({ by: e.currentTarget.value as SetupTurns["by"] })}
        >
          <option value="interval">After a time</option>
          <option value="timeOfDay">At times of the day</option>
        </select>
      </ConfigControlRow>
      {byTimeOfDay ? null : (
        <ConfigControlRow label="Show each for">
          <select
            className="config-input"
            aria-label="How long each setup is shown"
            value={everyMinutes}
            onChange={(e) => change({ everyMinutes: Number(e.currentTarget.value) })}
          >
            {TURN_MINUTES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutesText(minutes)}
              </option>
            ))}
          </select>
        </ConfigControlRow>
      )}
      {turns.length === 0 ? null : (
        <ul className="config-presets" aria-label="Setups that take turns">
          {inOrder.map(({ turn, index }) => (
            <TurnItem
              key={index}
              turn={turn}
              name={setups.find(({ id }) => id === turn.setup)?.name ?? null}
              isShown={index === shownIndex}
              isFirst={index === 0}
              byTimeOfDay={byTimeOfDay}
              onStart={(fromMinute) =>
                change({
                  turns: turns.map((other) => (other === turn ? { ...turn, fromMinute } : other)),
                })
              }
              onMoveUp={() => {
                const moved = [...turns];
                moved.splice(index - 1, 0, ...moved.splice(index, 1));
                change({ turns: moved });
              }}
              onRemove={() => change({ turns: turns.filter((other) => other !== turn) })}
            />
          ))}
        </ul>
      )}
      <ConfigControlRow label="Add">
        <select
          className="config-input"
          aria-label="Add a setup to the list"
          value=""
          onChange={(e) => change({ turns: addTurn(turns, e.currentTarget.value) })}
        >
          <option value="" disabled>
            Choose a setup
          </option>
          {setups.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </ConfigControlRow>
      {on && turns.length === 0 ? (
        <p className="config-section__hint">Add the setups that should take turns.</p>
      ) : null}
      {shownIndex === null || byTimeOfDay || turns.length < 2 ? null : (
        <div className="config-button-row">
          <button type="button" className="config-button" onClick={ui.showNext}>
            Show the next one
          </button>
        </div>
      )}
    </section>
  );
}
