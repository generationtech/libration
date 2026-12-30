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

import { useMemo, useState, type PointerEvent, type ReactElement } from "react";
import type { DisplayTimeConfig } from "../../config/appConfig";
import { resolveReferenceFrameCivilTimeZone } from "../../core/displayTimeReference";
import {
  compassPoint,
  skyDay,
  skyPosition,
  type SkyBody,
  type SkyDay,
  type SkyDayOfBody,
  type SkyPosition,
} from "../../core/observerSky";
import {
  lunarDistance,
  nextLunarApsides,
  nextLunarNodes,
  type LunarNode,
} from "../../core/lunarOrbit";
import { formatWallClockInTimeZone } from "../../core/timeFormat";
import {
  getCalendarYmdInZone,
  utcMsFromWallDateTimeInZone,
  zonedCalendarDayStartMs,
} from "../../core/wallTimeInZone";
import { REFERENCE_CITIES } from "../../data/referenceCities";
import { effectiveDemoWallClockZone } from "../config/demoTimeStartIso";
import "./SkyPanel.css";

const BODIES: readonly { id: SkyBody; name: string }[] = [
  { id: "sun", name: "Sun" },
  { id: "moon", name: "Moon" },
];

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** Longer than any civil day, shorter than two. */
const INTO_NEXT_DAY_MS = 30 * HOUR_MS;
const LABELLED_HOURS = [6, 12, 18];

/** The chart is drawn in these units and stretched to its box. */
const CHART_WIDTH = 100;
const CHART_HEIGHT = 180;

function chartPath(day: SkyDayOfBody): string {
  const last = day.altitudesDeg.length - 1;
  return day.altitudesDeg
    .map((altitude, i) => {
      const x = (CHART_WIDTH * i) / last;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${(90 - altitude).toFixed(2)}`;
    })
    .join("");
}

function degrees(value: number): string {
  const rounded = Math.round(value);
  return `${rounded < 0 ? "−" : ""}${Math.abs(rounded)}°`;
}

/** The sky over the reference city: where the Sun and Moon are, and their paths through the day. */
export function SkyPanel(props: {
  displayTime: DisplayTimeConfig;
  productInstantMs: number;
  onClose: () => void;
}): ReactElement {
  const { topBandAnchor, topBandMode } = props.displayTime;
  const cityId = topBandAnchor.mode === "fixedCity" ? topBandAnchor.cityId : null;
  const city = REFERENCE_CITIES.find((c) => c.id === cityId);
  const timeZone = effectiveDemoWallClockZone(
    topBandMode,
    resolveReferenceFrameCivilTimeZone(props.displayTime),
  );
  const hour12 = topBandMode === "local12";
  return (
    <section className="side-panel sky-panel" data-testid="sky-panel" aria-label="Sky over the reference city">
      <header className="side-panel__header">
        <h2 className="side-panel__title">{city ? `Sky over ${city.name}` : "Sky"}</h2>
        <button
          type="button"
          className="side-panel__close"
          aria-label="Hide the sky panel"
          onClick={props.onClose}
        >
          Hide
        </button>
      </header>
      {city ? (
        <CitySky
          latitudeDeg={city.latitude}
          longitudeDeg={city.longitude}
          timeZone={timeZone}
          hour12={hour12}
          nowMs={props.productInstantMs}
        />
      ) : (
        <p className="sky-panel__empty">Choose a reference city in Config to see its sky.</p>
      )}
      <MoonOrbit timeZone={timeZone} hour12={hour12} nowMs={props.productInstantMs} />
    </section>
  );
}

function CitySky(props: {
  latitudeDeg: number;
  longitudeDeg: number;
  timeZone: string;
  hour12: boolean;
  nowMs: number;
}): ReactElement {
  const { latitudeDeg, longitudeDeg, timeZone, hour12, nowMs } = props;
  /** A time of the day pointed at on the chart, as a fraction of the day. */
  const [pointedAt, setPointedAt] = useState<number | null>(null);

  const startMs = zonedCalendarDayStartMs(nowMs, timeZone);
  const day = useMemo(
    () =>
      skyDay(
        { latitudeDeg, longitudeDeg },
        startMs,
        zonedCalendarDayStartMs(startMs + INTO_NEXT_DAY_MS, timeZone),
      ),
    [latitudeDeg, longitudeDeg, startMs, timeZone],
  );
  const shownMs = pointedAt === null ? nowMs : startMs + pointedAt * (day.endMs - startMs);
  const position: Record<SkyBody, SkyPosition> = {
    sun: skyPosition("sun", { latitudeDeg, longitudeDeg }, shownMs),
    moon: skyPosition("moon", { latitudeDeg, longitudeDeg }, shownMs),
  };
  const clock = (utcMs: number): string =>
    formatWallClockInTimeZone(Math.round(utcMs / MINUTE_MS) * MINUTE_MS, timeZone, hour12, {
      includeSeconds: false,
    });

  return (
    <>
      <SkyChart
        day={day}
        shownMs={shownMs}
        position={position}
        timeZone={timeZone}
        clock={clock}
        isPointedAt={pointedAt !== null}
        onPoint={setPointedAt}
      />
      <table className="sky-panel__table">
        <thead>
          <tr>
            <td />
            <th scope="col">Altitude</th>
            <th scope="col">Direction</th>
            <th scope="col">Rises</th>
            <th scope="col">Sets</th>
          </tr>
        </thead>
        <tbody>
          {BODIES.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row">
                <span className={`sky-panel__key sky-panel__key--${id}`} aria-hidden />
                {name}
              </th>
              <td>{degrees(position[id].altitudeDeg)}</td>
              <td>
                {compassPoint(position[id].azimuthDeg)}{" "}
                <span className="sky-panel__azimuth">
                  {degrees(Math.round(position[id].azimuthDeg) % 360)}
                </span>
              </td>
              <Times all={day[id].risesMs} clock={clock} />
              <Times all={day[id].setsMs} clock={clock} />
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** The same everywhere on Earth, so it is here with or without a reference city. */
function MoonOrbit(props: { timeZone: string; hour12: boolean; nowMs: number }): ReactElement {
  const { timeZone, hour12, nowMs } = props;
  const distance = lunarDistance(nowMs);
  const { perigee, apogee, receding } = nextLunarApsides(nowMs);
  const { ascending, descending } = nextLunarNodes(nowMs);
  const rows = [
    { name: "Perigee", utcMs: perigee.utcMs, note: kilometres(perigee.km) },
    { name: "Apogee", utcMs: apogee.utcMs, note: kilometres(apogee.km) },
    { name: "Ascending node", utcMs: ascending.utcMs, note: nodeNote(ascending) },
    { name: "Descending node", utcMs: descending.utcMs, note: nodeNote(descending) },
  ].sort((a, b) => a.utcMs - b.utcMs);
  /** To the hour, as almanacs give these: the moment itself is known no better than some minutes. */
  const when = (utcMs: number): string => {
    const hourMs = Math.round(utcMs / HOUR_MS) * HOUR_MS;
    const date = new Date(hourMs).toLocaleDateString("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
    });
    const time = formatWallClockInTimeZone(hourMs, timeZone, hour12, { includeSeconds: false });
    return `${date}, ${time}`;
  };
  return (
    <section aria-label="The Moon's orbit">
      <h3 className="sky-panel__subtitle">The Moon’s orbit</h3>
      <p className="sky-panel__distance">
        {kilometres(distance.km)} away, {receding ? "moving away" : "coming closer"}.{" "}
        {distance.apparentDiameterDeg.toFixed(2)}° across.
      </p>
      <table className="sky-panel__table sky-panel__table--orbit">
        <tbody>
          {rows.map(({ name, utcMs, note }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{when(utcMs)}</td>
              <td>{note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function kilometres(km: number): string {
  return `${(Math.round(km / 100) * 100).toLocaleString("en-US")} km`;
}

/** What decides whether the Moon makes an eclipse there: how near the Sun is to the line of nodes. */
function nodeNote({ eclipse, sunDistanceDeg }: LunarNode): string {
  if (eclipse !== null) {
    return eclipse === "solar" ? "Solar eclipse" : "Lunar eclipse";
  }
  return `Sun ${degrees(sunDistanceDeg)} away`;
}

/** A day has one rise and one set at most places, but the Moon skips one about once a month. */
function Times(props: { all: readonly number[]; clock: (utcMs: number) => string }): ReactElement {
  return props.all.length === 0 ? (
    <td className="sky-panel__none">Not today</td>
  ) : (
    <td>{props.all.map(props.clock).join(", ")}</td>
  );
}

/** Both altitudes through the day. The table says the same in words, so this is hidden from readers. */
function SkyChart(props: {
  day: SkyDay;
  shownMs: number;
  position: Record<SkyBody, SkyPosition>;
  timeZone: string;
  clock: (utcMs: number) => string;
  isPointedAt: boolean;
  onPoint: (at: number | null) => void;
}): ReactElement {
  const { day, clock, onPoint, position, timeZone } = props;
  const { startMs, endMs } = day;
  const percent = (utcMs: number): string => `${(100 * (utcMs - startMs)) / (endMs - startMs)}%`;
  const paths = useMemo(() => ({ sun: chartPath(day.sun), moon: chartPath(day.moon) }), [day]);
  const hours = useMemo(() => {
    const { y, m, d } = getCalendarYmdInZone(startMs, timeZone);
    return LABELLED_HOURS.map((h) => utcMsFromWallDateTimeInZone(y, m, d, h, 0, 0, 0, timeZone)).filter(
      (ms) => ms !== null,
    );
  }, [startMs, timeZone]);

  const point = (event: PointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    onPoint(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
  };
  const shownAt = percent(props.shownMs);

  return (
    <div className="sky-chart" aria-hidden>
      <div
        className="sky-chart__plot"
        data-testid="sky-chart"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => onPoint(null)}
      >
        <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none">
          <clipPath id="sky-chart-above">
            <rect width={CHART_WIDTH} height={90} />
          </clipPath>
          <rect className="sky-chart__ground" y={90} width={CHART_WIDTH} height={90} />
          {BODIES.map(({ id }) => (
            <g key={id} className={`sky-chart__path sky-chart__path--${id}`}>
              <path className="sky-chart__path-below" d={paths[id]} />
              <path clipPath="url(#sky-chart-above)" d={paths[id]} />
            </g>
          ))}
          <path className="sky-chart__horizon" d={`M0 90H${CHART_WIDTH}`} />
        </svg>
        <span className="sky-chart__now" style={{ left: shownAt }} />
        {BODIES.map(({ id }) => (
          <span
            key={id}
            className={`sky-chart__body sky-chart__body--${id}`}
            style={{
              left: shownAt,
              top: `${(100 * (90 - position[id].altitudeDeg)) / CHART_HEIGHT}%`,
              opacity: position[id].altitudeDeg < 0 ? 0.55 : 1,
            }}
          />
        ))}
      </div>
      <div className="sky-chart__hours">
        {props.isPointedAt ? (
          <span className="sky-chart__pointed" style={{ left: shownAt }}>
            {clock(props.shownMs)}
          </span>
        ) : (
          hours.map((ms) => (
            <span key={ms} style={{ left: percent(ms) }}>
              {clock(ms)}
            </span>
          ))
        )}
      </div>
    </div>
  );
}
