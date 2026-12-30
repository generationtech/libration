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

/** The timeline: scrub, play, change speed, go to a date, and return to live. */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { isDemoTimeActive } from "../../app/demoPlayback";
import type { ProductClock } from "../../app/productClock";
import {
  clockSpeed,
  EARLIEST_NAVIGABLE_MS,
  endNavigation,
  isClockPaused,
  LATEST_NAVIGABLE_MS,
  navigatedData,
  seekClock,
  setClockPaused,
  setClockSpeed,
} from "../../app/timeNavigation";
import type { DataConfig, TopBandTimeMode } from "../../config/appConfig";
import { formatWallClockInTimeZone } from "../../core/timeFormat";
import {
  demoStartCalendarDateFromCommittedIso,
  demoStartEditableTimeTextFromCommittedIso,
  demoStartTimeFieldPlaceholder,
  effectiveDemoWallClockZone,
  mergeDemoWallTimeTextIntoCommittedIso,
  mergeDemoWallYmdIntoCommittedIso,
} from "../config/demoTimeStartIso";
import {
  clampSpanMs,
  stepInstant,
  TIMELINE_SPAN_DEFAULT_MS,
  TIMELINE_SPAN_MAX_MS,
  TIMELINE_SPAN_MIN_MS,
  timelineGrid,
} from "./timelineScale";
import { TimelineTape } from "./TimelineTape";
import "./Timeline.css";

const ZOOM_STEP = 2;
/** The grid is chosen from this width when naming steps, before the tape has been laid out. */
const FALLBACK_TAPE_WIDTH_PX = 640;
/** Seconds are unreadable once they run faster than this. */
const SECONDS_READABLE_BELOW_SPEED = 30;

const SPEEDS: readonly { value: number; label: string }[] = [
  { value: 1, label: "Real time" },
  { value: 60, label: "1 min/s" },
  { value: 600, label: "10 min/s" },
  { value: 3600, label: "1 h/s" },
  { value: 21_600, label: "6 h/s" },
  { value: 86_400, label: "1 day/s" },
  { value: 604_800, label: "1 week/s" },
];

export type TimelineProps = {
  clock: ProductClock;
  /** The configured data settings, without navigation. */
  configuredData: () => DataConfig;
  topBandMode: TopBandTimeMode;
  resolvedReferenceTimeZone: string;
  /** Called when the user asks for the present, to turn off a configured Demo time. */
  onLive: () => void;
};

type ClockView = { text: string; live: boolean; paused: boolean; speed: number };

export function Timeline({
  clock,
  configuredData,
  topBandMode,
  resolvedReferenceTimeZone,
  onLive,
}: TimelineProps) {
  const timeZone = effectiveDemoWallClockZone(topBandMode, resolvedReferenceTimeZone);
  const hour12 = topBandMode === "local12";
  const [spanMs, setSpanMs] = useState(TIMELINE_SPAN_DEFAULT_MS);
  const spanMsRef = useRef(spanMs);
  spanMsRef.current = spanMs;
  const barRef = useRef<HTMLDivElement | null>(null);
  const [editing, setEditing] = useState(false);
  const pausedBeforeScrubRef = useRef(false);

  const readClock = (): ClockView => {
    const live = !isDemoTimeActive(navigatedData(clock, configuredData()));
    const speed = clockSpeed(clock, configuredData());
    return {
      text: describeInstant(clock.productInstantMs, timeZone, hour12, speed),
      live,
      paused: isClockPaused(clock),
      speed,
    };
  };
  const readClockRef = useRef(readClock);
  readClockRef.current = readClock;
  const [view, setView] = useState(readClock);

  useEffect(() => {
    let handle = 0;
    const follow = (): void => {
      handle = requestAnimationFrame(follow);
      const next = readClockRef.current();
      setView((prev) => (sameView(prev, next) ? prev : next));
    };
    follow();
    return () => cancelAnimationFrame(handle);
  }, []);

  const seek = (utcMs: number, paused?: boolean): void =>
    seekClock(clock, configuredData(), utcMs, Date.now(), paused === undefined ? {} : { paused });

  const tapeWidthPx = (): number =>
    barRef.current?.querySelector(".timeline__tape")?.clientWidth || FALLBACK_TAPE_WIDTH_PX;
  const grid = timelineGrid(spanMs / tapeWidthPx());
  const stepBy = (step: typeof grid.tick, direction: 1 | -1): void =>
    seek(stepInstant(clock.productInstantMs, step, direction, timeZone));

  const goLive = (): void => {
    endNavigation(clock);
    onLive();
  };

  const onTapeKey = (event: KeyboardEvent): void => {
    const act: Record<string, () => void> = {
      ArrowLeft: () => stepBy(grid.tick, -1),
      ArrowRight: () => stepBy(grid.tick, 1),
      PageDown: () => stepBy(grid.label, -1),
      PageUp: () => stepBy(grid.label, 1),
      Home: goLive,
      " ": () => setClockPaused(clock, configuredData(), !isClockPaused(clock), Date.now()),
      "+": () => setSpanMs((span) => clampSpanMs(span / ZOOM_STEP)),
      "-": () => setSpanMs((span) => clampSpanMs(span * ZOOM_STEP)),
    };
    const action = act[event.key];
    if (action && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      action();
    }
  };

  const speeds = SPEEDS.some(({ value }) => value === view.speed)
    ? SPEEDS
    : [...SPEEDS, { value: view.speed, label: `${view.speed}×` }];

  return (
    <div ref={barRef} className="timeline" role="group" aria-label="Timeline">
      <div className="timeline__controls">
        <button
          type="button"
          className="scene-toolbar__button timeline__icon"
          aria-label={`Back ${grid.tick.name}`}
          title={`Back ${grid.tick.name}`}
          onClick={() => stepBy(grid.tick, -1)}
        >
          <Icon path="M10 3 5 8l5 5" />
        </button>
        <button
          type="button"
          className="scene-toolbar__button timeline__icon"
          aria-label={view.paused ? "Play" : "Pause"}
          title={view.paused ? "Play" : "Pause"}
          onClick={() => setClockPaused(clock, configuredData(), !view.paused, Date.now())}
        >
          <Icon path={view.paused ? "M5 3.5v9l7.5-4.5z" : "M5.5 3.5v9M10.5 3.5v9"} />
        </button>
        <button
          type="button"
          className="scene-toolbar__button timeline__icon"
          aria-label={`Forward ${grid.tick.name}`}
          title={`Forward ${grid.tick.name}`}
          onClick={() => stepBy(grid.tick, 1)}
        >
          <Icon path="m6 3 5 5-5 5" />
        </button>
        <select
          className="scene-toolbar__select"
          aria-label="Speed"
          value={view.speed}
          onChange={(event) =>
            setClockSpeed(clock, configuredData(), Number(event.currentTarget.value), Date.now())
          }
        >
          {speeds.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {editing ? (
          <GoToDate
            shownIsoUtc={new Date(clock.productInstantMs).toISOString()}
            topBandMode={topBandMode}
            resolvedReferenceTimeZone={resolvedReferenceTimeZone}
            onGo={(utcMs) => {
              seek(utcMs);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <button
            type="button"
            className="scene-toolbar__button timeline__readout"
            title="Go to a date"
            aria-label={`${view.text}. Go to a date`}
            onClick={() => setEditing(true)}
          >
            {view.text}
          </button>
        )}
        <button
          type="button"
          className="scene-toolbar__button timeline__icon"
          aria-label="Show a longer period"
          title="Show a longer period"
          disabled={spanMs >= TIMELINE_SPAN_MAX_MS}
          onClick={() => setSpanMs(clampSpanMs(spanMs * ZOOM_STEP))}
        >
          <Icon path="M3.5 8h9" />
        </button>
        <button
          type="button"
          className="scene-toolbar__button timeline__icon"
          aria-label="Show a shorter period"
          title="Show a shorter period"
          disabled={spanMs <= TIMELINE_SPAN_MIN_MS}
          onClick={() => setSpanMs(clampSpanMs(spanMs / ZOOM_STEP))}
        >
          <Icon path="M3.5 8h9M8 3.5v9" />
        </button>
        <button
          type="button"
          className="scene-toolbar__button timeline__live"
          aria-pressed={view.live}
          onClick={goLive}
        >
          Live
        </button>
      </div>
      <TimelineTape
        shownMs={() => clock.productInstantMs}
        spanMsRef={spanMsRef}
        onSpan={setSpanMs}
        timeZone={timeZone}
        hour12={hour12}
        valueText={view.text}
        onScrubStart={() => {
          pausedBeforeScrubRef.current = isClockPaused(clock);
        }}
        onScrub={(utcMs) => seek(utcMs, true)}
        onScrubEnd={() => seek(clock.productInstantMs, pausedBeforeScrubRef.current)}
        onJump={(utcMs) => seek(utcMs)}
        onKey={onTapeKey}
      />
    </div>
  );
}

function sameView(a: ClockView, b: ClockView): boolean {
  return a.text === b.text && a.live === b.live && a.paused === b.paused && a.speed === b.speed;
}

function describeInstant(utcMs: number, timeZone: string, hour12: boolean, speed: number): string {
  const date = new Date(utcMs).toLocaleDateString("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const time = formatWallClockInTimeZone(utcMs, timeZone, hour12, {
    includeSeconds: speed < SECONDS_READABLE_BELOW_SPEED,
  });
  return `${date} · ${time}`;
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden>
      <path d={path} />
    </svg>
  );
}

function GoToDate({
  shownIsoUtc,
  topBandMode,
  resolvedReferenceTimeZone,
  onGo,
  onCancel,
}: {
  shownIsoUtc: string;
  topBandMode: TopBandTimeMode;
  resolvedReferenceTimeZone: string;
  onGo: (utcMs: number) => void;
  onCancel: () => void;
}) {
  // The clock keeps running behind the form; what is typed is measured from where it opened.
  const [openedAt] = useState(shownIsoUtc);
  const zoneArgs = [topBandMode, resolvedReferenceTimeZone] as const;
  const [date, setDate] = useState(
    () => demoStartCalendarDateFromCommittedIso(openedAt, ...zoneArgs) ?? "",
  );
  const [time, setTime] = useState(() =>
    demoStartEditableTimeTextFromCommittedIso(openedAt, ...zoneArgs),
  );
  const onDate = mergeDemoWallYmdIntoCommittedIso(openedAt, date, ...zoneArgs);
  const target = onDate && mergeDemoWallTimeTextIntoCommittedIso(onDate, time, ...zoneArgs);
  const targetMs = target ? Date.parse(target) : NaN;
  const valid = targetMs >= EARLIEST_NAVIGABLE_MS && targetMs <= LATEST_NAVIGABLE_MS;

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (valid) {
      onGo(targetMs);
    }
  };
  return (
    <form
      className="timeline__goto"
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          onCancel();
        }
      }}
    >
      <input
        type="date"
        aria-label="Date to show"
        autoFocus
        min="1900-01-01"
        max="2100-12-31"
        value={date}
        onChange={(event) => setDate(event.currentTarget.value)}
      />
      <input
        type="text"
        aria-label="Time to show"
        autoComplete="off"
        spellCheck={false}
        placeholder={demoStartTimeFieldPlaceholder(topBandMode)}
        value={time}
        aria-invalid={!valid}
        onChange={(event) => setTime(event.currentTarget.value)}
      />
      <button type="submit" className="scene-toolbar__button" disabled={!valid}>
        Go
      </button>
      <button type="button" className="scene-toolbar__button" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
