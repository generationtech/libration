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

/** The event browser: a year of eclipses, seasons, supermoons, and conjunctions to go to and play. */

import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { DisplayTimeConfig } from "../../config/appConfig";
import { isSkyEventOnMap } from "../../config/v2/skyEventLayers";
import type { SceneConfig } from "../../config/v2/sceneConfig";
import { resolveReferenceFrameCivilTimeZone } from "../../core/displayTimeReference";
import { formatEclipseRelativeTime } from "../../core/eclipse/eclipseEventCopy";
import {
  nextSkyEvent,
  SKY_EVENTS_FIRST_YEAR,
  SKY_EVENTS_LAST_YEAR,
  skyEventsOfYear,
  type SkyEvent,
  type SkyEventKind,
} from "../../core/skyEvents/skyEvents";
import { formatWallClockInTimeZone } from "../../core/timeFormat";
import { getCalendarYmdInZone } from "../../core/wallTimeInZone";
import { effectiveDemoWallClockZone } from "../config/demoTimeStartIso";
import "./EventPanel.css";

const FILTERS: readonly { name: string; kinds: readonly SkyEventKind[] }[] = [
  { name: "Eclipses", kinds: ["solarEclipse", "lunarEclipse"] },
  { name: "Seasons", kinds: ["season"] },
  { name: "Supermoons", kinds: ["supermoon"] },
  { name: "Conjunctions", kinds: ["conjunction"] },
];

const MINUTE_MS = 60_000;

export type EventPanelProps = {
  displayTime: DisplayTimeConfig;
  scene: SceneConfig;
  productInstantMs: number;
  /** Whether the time shown is about the present. */
  isLive: boolean;
  onGoTo: (event: SkyEvent) => void;
  onPlay: (event: SkyEvent) => void;
  onShowOnMap: (event: SkyEvent) => void;
  onLive: () => void;
  onClose: () => void;
};

export function EventPanel(props: EventPanelProps): ReactElement {
  const { displayTime, scene, productInstantMs: nowMs } = props;
  const { topBandMode } = displayTime;
  const timeZone = effectiveDemoWallClockZone(
    topBandMode,
    resolveReferenceFrameCivilTimeZone(displayTime),
  );
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The year paged or gone to; without one the list follows the time shown. */
  const [chosenYear, setChosenYear] = useState<number | null>(null);

  const wanted = useMemo(() => {
    const kinds = FILTERS.filter(({ name }) => !hidden.includes(name)).flatMap((f) => f.kinds);
    return (event: SkyEvent): boolean => kinds.includes(event.kind);
  }, [hidden]);

  const shownYear = clampYear(getCalendarYmdInZone(nowMs, timeZone).y);
  const next = nextSkyEvent(nowMs, timeZone, wanted);
  // Late in December this is already next year's list, which has what comes next.
  const followedYear = next ? getCalendarYmdInZone(next.utcMs, timeZone).y : shownYear;
  const year = chosenYear ?? followedYear;
  const events = skyEventsOfYear(year, timeZone).filter(wanted);

  // Moving the time shown to another year, by the timeline for one, takes the list along.
  useEffect(() => {
    setChosenYear((chosen) => (chosen === shownYear ? chosen : null));
  }, [shownYear]);

  const listRef = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const list = listRef.current;
    const at = list?.querySelector<HTMLElement>("[aria-current], .event-panel__item--next");
    if (list) {
      list.scrollTop = at ? at.offsetTop - list.clientHeight / 3 : 0;
    }
  }, [year, wanted]);

  // Its details open under it, which for the last ones in view is out of sight.
  useEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && selected) {
      const bottom = selected.offsetTop + selected.offsetHeight;
      list.scrollTop = Math.max(list.scrollTop, bottom - list.clientHeight);
    }
  }, [selectedId]);

  const date = (utcMs: number, weekday?: "long"): string =>
    new Date(utcMs).toLocaleDateString("en-US", { timeZone, month: "short", day: "numeric", weekday });
  const clock = (utcMs: number): string =>
    formatWallClockInTimeZone(
      Math.round(utcMs / MINUTE_MS) * MINUTE_MS,
      timeZone,
      topBandMode === "local12",
      { includeSeconds: false },
    );

  const goTo = (event: SkyEvent): void => {
    setSelectedId(event.id);
    setChosenYear(year);
    props.onGoTo(event);
  };

  return (
    <section className="side-panel side-panel--passing event-panel" data-testid="event-panel" aria-label="Events in the sky">
      <header className="side-panel__header">
        <h2 className="side-panel__title">Events</h2>
        <div className="event-panel__year">
          <button
            type="button"
            className="side-panel__button"
            aria-label="The year before"
            disabled={year <= SKY_EVENTS_FIRST_YEAR}
            onClick={() => setChosenYear(year - 1)}
          >
            ‹
          </button>
          <span aria-live="polite">{year}</span>
          <button
            type="button"
            className="side-panel__button"
            aria-label="The year after"
            disabled={year >= SKY_EVENTS_LAST_YEAR}
            onClick={() => setChosenYear(year + 1)}
          >
            ›
          </button>
        </div>
        <button
          type="button"
          className="side-panel__close"
          aria-label="Hide the events"
          onClick={props.onClose}
        >
          Hide
        </button>
      </header>
      <div className="event-panel__filters" role="group" aria-label="Kinds of event">
        {FILTERS.map(({ name }) => (
          <button
            key={name}
            type="button"
            className="side-panel__button event-panel__filter"
            aria-pressed={!hidden.includes(name)}
            onClick={() =>
              setHidden((names) =>
                names.includes(name) ? names.filter((n) => n !== name) : [...names, name],
              )
            }
          >
            {name}
          </button>
        ))}
      </div>
      {events.length === 0 ? <p className="event-panel__none">None in {year}.</p> : null}
      <ol ref={listRef} className="event-panel__list">
        {events.map((event) => {
          const isSelected = event.id === selectedId;
          const isNext = event.id === next?.id;
          const isPast = event.endMs < nowMs;
          return (
            <li
              key={event.id}
              className={[
                "event-panel__item",
                isNext && "event-panel__item--next",
                isPast && !isSelected && "event-panel__item--past",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={isSelected || undefined}
            >
              <button type="button" className="event-panel__event" onClick={() => goTo(event)}>
                <span className="event-panel__date">{date(event.utcMs)}</span>
                <span>{event.title}</span>
                {isNext ? (
                  <span className="event-panel__until">
                    {formatEclipseRelativeTime(nowMs, event.utcMs, timeZone)}
                  </span>
                ) : null}
              </button>
              {isSelected ? (
                <div className="event-panel__detail">
                  <p>
                    {date(event.utcMs, "long")}, {clock(event.utcMs)}
                    {event.startMs < event.endMs ? " at its greatest" : ""}. {event.detail}.
                  </p>
                  <button
                    type="button"
                    className="side-panel__button side-panel__action"
                    aria-label={`Play ${event.title}`}
                    onClick={() => props.onPlay(event)}
                  >
                    Play
                  </button>
                  {isSkyEventOnMap(scene, event) ? null : (
                    <button
                      type="button"
                      className="side-panel__button side-panel__action"
                      onClick={() => props.onShowOnMap(event)}
                    >
                      Show on the map
                    </button>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {props.isLive ? null : (
        <button
          type="button"
          className="side-panel__button side-panel__action event-panel__live"
          onClick={() => {
            setSelectedId(null);
            setChosenYear(null);
            props.onLive();
          }}
        >
          Back to now
        </button>
      )}
    </section>
  );
}

function clampYear(year: number): number {
  return Math.min(SKY_EVENTS_LAST_YEAR, Math.max(SKY_EVENTS_FIRST_YEAR, year));
}
