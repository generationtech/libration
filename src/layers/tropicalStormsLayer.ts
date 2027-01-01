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
import { SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED } from "../config/sceneLayerOrder";
import { createMapLine } from "../core/mapLine";
import { remember } from "../core/remember";
import { stormPlume, type StormPlume } from "../core/stormPlume";
import { runLonLat, runsBetween, type StormRunGroup, type StormRuns } from "../core/stormRuns";
import {
  fixAt,
  knownPath,
  pathBetween,
  stormAt,
  unwrapPath,
  type Storm,
  type StormFix,
} from "../core/tropicalStorms";
import {
  normalizeTropicalStormsPresentation,
  type TropicalStormsPresentation,
} from "../core/tropicalStormsPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import { overlayReadabilityHintsAt } from "./overlayReadabilityHintsAt";
import {
  TROPICAL_STORMS_KIND,
  type DrawnStorm,
  type StormRunSheets,
  type TropicalStormsPayload,
} from "./tropicalStormsPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const TROPICAL_STORMS_LAYER_ID = "layer.tropicalStorms";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** A storm goes less than a pixel in a minute, and the many paths from it need to follow less closely. */
const RUNS_EVERY_MS = 10 * MINUTE_MS;
const PLUME_EVERY_MS = 2 * HOUR_MS;
/** What really happened is of interest from here on. */
const OUTCOME_FROM_MS = 3 * HOUR_MS;
const RUN_SHEETS = 6;
/** Of a turn of the storm signs. */
const TURN_MS = 16_000;
/** When time runs fast they turn no faster than is pleasant to look at. */
const MOST_TURN_MS = 60;

const NO_PINS: DrawnPinNames = { scale: "medium", pins: [] };

/** The storms at the time shown, the way they came, and the ways they may go. */
export function createTropicalStormsLayer(options: {
  zIndex?: number;
  opacity?: number;
  presentation?: TropicalStormsPresentation;
  /** The pins that are drawn with names, to keep clear of. */
  pinNames?: DrawnPinNames;
  creditRow?: number;
}): Layer {
  const { opacity = 1, pinNames = NO_PINS, creditRow = 0 } = options;
  const presentation = normalizeTropicalStormsPresentation(options.presentation);
  const { showRuns, showPlume, showForming, forecastDays } = presentation;

  const drawStorms = remember((storms: readonly Storm[], minute: number) =>
    storms.flatMap((storm) => drawnStorm(storm, minute * MINUTE_MS, presentation) ?? []),
  );
  const drawRuns = remember((runs: StormRuns, storms: readonly Storm[] | null, step: number) =>
    wantedRuns(runs, storms, step * RUNS_EVERY_MS),
  );
  const drawPlume = remember((runs: StormRuns, storms: readonly Storm[] | null, step: number) =>
    stormPlume(wantedRuns(runs, storms, step * PLUME_EVERY_MS).groups, runs.runCount),
  );

  function wantedRuns(
    runs: StormRuns,
    storms: readonly Storm[] | null,
    fromMs: number,
  ): DrawnRuns {
    const { groups, forming } = runsBetween(
      runs,
      fromMs,
      fromMs + forecastDays * DAY_MS,
      storms && storms.flatMap((storm) => stormAt(storm, fromMs) ?? []),
    );
    const wanted = groups.filter(({ isForming }) => showForming || !isForming);
    return {
      groups: wanted,
      forming: showForming ? forming : [],
      sheets: showRuns ? runSheets(wanted) : [],
    };
  }

  let turn = 0;
  let turnedAtMs: number | null = null;
  const turnTo = (utcMs: number): number => {
    const goneMs = Math.abs(utcMs - (turnedAtMs ?? utcMs));
    turnedAtMs = utcMs;
    turn = (turn + Math.min(goneMs, MOST_TURN_MS) / TURN_MS) % 1;
    return turn * 2 * Math.PI;
  };

  return {
    id: TROPICAL_STORMS_LAYER_ID,
    name: "Tropical storms",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const data = time.dynamicDataLifecycle;
      const view = data?.getPreparedStorms?.();
      const storms = view?.storms ?? null;
      const source = `Storms: ${view?.isRecord ? "NOAA IBTrACS" : "GDACS"}`;
      const runs = showRuns || showPlume || showForming ? (data?.getPreparedStormRuns?.() ?? null) : null;
      const drawnRuns = runs ? drawRuns(runs, storms, Math.floor(time.now / RUNS_EVERY_MS)) : null;
      const plume: StormPlume | null =
        runs && showPlume ? drawPlume(runs, storms, Math.floor(time.now / PLUME_EVERY_MS)) : null;
      const payload: TropicalStormsPayload = {
        kind: TROPICAL_STORMS_KIND,
        storms: drawStorms(storms ?? NO_STORMS, Math.floor(time.now / MINUTE_MS)),
        forming: drawnRuns?.forming ?? [],
        runs: drawnRuns?.sheets ?? [],
        plume,
        turn: turnTo(time.now),
        pinNames,
        credit: runs
          ? `${source} · © ${new Date(runs.startMs).getUTCFullYear()} ECMWF, CC BY 4.0`
          : source,
        creditRow,
        presentation,
        readability: overlayReadabilityHintsAt(time),
      };
      const isEmpty = payload.storms.length === 0 && (drawnRuns?.groups.length ?? 0) === 0;
      return { visible: !isEmpty, opacity, data: payload };
    },
  };
}

const NO_STORMS: readonly Storm[] = [];

type DrawnRuns = Pick<TropicalStormsPayload, "forming"> & {
  readonly groups: readonly StormRunGroup[];
  readonly sheets: StormRunSheets;
};

/** Null when the storm is not there at the time. */
export function drawnStorm(
  storm: Storm,
  utcMs: number,
  { showTrack, showForecast, showOutcome }: TropicalStormsPresentation,
): DrawnStorm | null {
  const at = stormAt(storm, utcMs);
  if (at === null) return null;
  const path = knownPath(storm);
  const lastKnownMs = storm.track[storm.track.length - 1]!.timeMs;
  // From where it is, which may not be where the forecast had it.
  const ahead = unwrapPath([at, ...storm.forecast.filter(({ timeMs }) => timeMs > utcMs)]);
  const forecast = showForecast ? pathBetween(ahead, utcMs, Infinity) : [];
  const endMs = ahead[ahead.length - 1]!.timeMs;
  const days: StormFix[] = [];
  for (let ms = utcMs + DAY_MS; showForecast && ms <= endMs; ms += DAY_MS) days.push(fixAt(ahead, ms)!);
  return {
    storm,
    at,
    past: showTrack ? pathBetween(path, -Infinity, utcMs) : [],
    forecast,
    days,
    outcome:
      showOutcome && lastKnownMs - utcMs > OUTCOME_FROM_MS
        ? pathBetween(storm.track, utcMs, Infinity)
        : [],
  };
}

function runSheets(groups: readonly StormRunGroup[]): StormRunSheets {
  const lines = groups.flatMap(({ runs }) => runs.map((run) => createMapLine(runLonLat(run))));
  return Array.from({ length: RUN_SHEETS }, (_, sheet) =>
    lines.filter((_, i) => i % RUN_SHEETS === sheet),
  );
}
