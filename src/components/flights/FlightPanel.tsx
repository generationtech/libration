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
/** Finds a flight by its number, and tells where it is. */

import { useState, type ReactElement } from "react";
import type { FlightWatchState } from "../../app/flightWatch";
import type { DisplayTimeConfig } from "../../config/appConfig";
import type { MapPlace } from "../../core/earthMap";
import { parseFlightQuery, type FlightQuery } from "../../core/flightNumber";
import { flightText } from "../../core/flightText";
import { FLIGHT_PROVIDERS } from "../../relay/flightProviders";
import { flightClock } from "./flightClock";
import { flightProblemText } from "./flightProblemText";
import "./FlightPanel.css";

export type FlightPanelProps = {
  displayTime: DisplayTimeConfig;
  state: FlightWatchState;
  /** The greatest cities first; empty until they are loaded. */
  places: readonly MapPlace[];
  productInstantMs: number;
  /** Whether the time shown is about the present. */
  isLive: boolean;
  isLayerOn: boolean;
  isOnMap: boolean;
  isFollowing: boolean;
  onFind: (query: FlightQuery) => void;
  onFollow: (isFollowed: boolean) => void;
  onStop: () => void;
  onShowOnMap: () => void;
  onLive: () => void;
  areAllShown: boolean;
  /** What can be said about all aircraft while they are shown. */
  allStatus: string | null;
  onShowAll: (areShown: boolean) => void;
  onClose: () => void;
};

export function FlightPanel(props: FlightPanelProps): ReactElement {
  const { displayTime, state, productInstantMs: nowMs, places, isFollowing } = props;
  const { flight, problem, quota, isLooking, asked } = state;
  const [entry, setEntry] = useState(asked?.label ?? "");
  const [isUnreadable, setIsUnreadable] = useState(false);

  const clock = flightClock(displayTime);
  const text = flight && flightText(flight, { nowMs, places, clock });

  return (
    <section
      className="side-panel side-panel--passing flight-panel"
      data-testid="flight-panel"
      aria-label="Flights"
    >
      <header className="side-panel__header">
        <h2 className="side-panel__title">Flights</h2>
        <button
          type="button"
          className="side-panel__close"
          aria-label="Hide the flights"
          onClick={props.onClose}
        >
          Hide
        </button>
      </header>
      <form
        className="flight-panel__search"
        onSubmit={(e) => {
          e.preventDefault();
          const query = parseFlightQuery(entry);
          setIsUnreadable(query === null);
          if (query) {
            props.onFind(query);
          }
        }}
      >
        <input
          type="text"
          className="flight-panel__entry"
          aria-label="Flight number"
          placeholder="Flight number, such as LH 401"
          value={entry}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setEntry(e.currentTarget.value);
            setIsUnreadable(false);
          }}
        />
        <button type="submit" className="side-panel__button side-panel__action" disabled={isLooking}>
          Find
        </button>
      </form>
      <div aria-live="polite">
        {isUnreadable ? (
          <p className="flight-panel__note">
            This is not a flight number. They look like LH 401, or DLH401.
          </p>
        ) : isLooking ? (
          <p className="flight-panel__note">Looking for {asked?.label}…</p>
        ) : problem ? (
          <p className="flight-panel__note">
            {flight ? "Not brought up to date. " : `${asked?.label}: `}
            {flightProblemText(problem, clock)}
          </p>
        ) : null}
        {flight || problem || isLooking || isUnreadable ? null : (
          <p className="flight-panel__note">
            Shows a flight that is in the air now, and the way it came.
          </p>
        )}
      </div>
      {flight && text ? (
        <>
          <h3 className="flight-panel__name">
            {flight.label}
            {flight.airlineName ? <span>{flight.airlineName}</span> : null}
          </h3>
          <p className="flight-panel__status">{text.status}</p>
          <dl className="flight-panel__facts">
            {text.facts.map(({ name, value }) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flight-panel__actions">
            {props.isLayerOn ? (
              <button
                type="button"
                className="side-panel__button side-panel__action"
                disabled={!props.isOnMap && !isFollowing}
                onClick={() => props.onFollow(!isFollowing)}
              >
                {isFollowing ? "Stop following" : "Follow"}
              </button>
            ) : (
              <button
                type="button"
                className="side-panel__button side-panel__action"
                onClick={props.onShowOnMap}
              >
                Show on the map
              </button>
            )}
            <button
              type="button"
              className="side-panel__button side-panel__action"
              onClick={props.onStop}
            >
              Remove
            </button>
          </div>
        </>
      ) : null}
      {props.isLive ? null : (
        <p className="flight-panel__note">
          The map shows another time.{" "}
          <button
            type="button"
            className="side-panel__button side-panel__action"
            onClick={props.onLive}
          >
            Back to now
          </button>
        </p>
      )}
      <section className="flight-panel__all" aria-label="All aircraft">
        <label>
          <input
            type="checkbox"
            checked={props.areAllShown}
            onChange={(e) => props.onShowAll(e.currentTarget.checked)}
          />
          Show all aircraft in the world
        </label>
        {props.allStatus ? (
          <p className="flight-panel__note" aria-live="polite">
            {props.allStatus}
          </p>
        ) : null}
      </section>
      <p className="flight-panel__source">
        {FLIGHT_PROVIDERS[flight?.provider ?? "adsbLol"].credit}
        {quota ? `. ${quota.left} of ${quota.limit} lookups left today.` : null}
      </p>
    </section>
  );
}
