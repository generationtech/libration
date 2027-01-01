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
/** The storms of one day, and where ECMWF's ensemble had them go, for the `tropical-storms` scenario. */

import type { StormFix, StormReach } from "../core/tropicalStorms";
import recorded from "./tropicalStormsScenario.json";
import type { VisualScenarioStorms } from "./visualScenarioRuntime";

export const TROPICAL_STORMS_SCENARIO_UTC = "2024-10-08T12:30:00.000Z";

const { startMs, runCount, storms, groups } = recorded;

/** Times are in hours from the start of the forecast. */
const atHour = (hours: number): number => startMs + hours * 3_600_000;

type RecordedFix = readonly (number | null | readonly (readonly number[])[])[];

function fixOf([hours, lonDeg, latDeg, windKt, pressureHpa, reach]: RecordedFix): StormFix {
  return {
    timeMs: atHour(hours as number),
    lonDeg: lonDeg as number,
    latDeg: latDeg as number,
    windKt: windKt as number,
    pressureHpa: pressureHpa as number | null,
    reach: (reach ?? null) as StormReach | null,
  };
}

export function buildTropicalStormsScenario(): VisualScenarioStorms {
  return {
    storms: {
      storms: storms.map(({ id, name, issued, track, forecast }) => ({
        id,
        name,
        track: track.map(fixOf),
        forecast: forecast.map(fixOf),
        issuedMs: issued === null ? null : atHour(issued),
        isOver: true,
      })),
      readAtMs: Date.parse(TROPICAL_STORMS_SCENARIO_UTC),
      isRecord: false,
    },
    runs: {
      startMs,
      runCount,
      groups: groups.map(({ id, isForming, runs }) => ({
        id,
        isForming,
        runs: runs.map((run) =>
          run.map(([hours, lonDeg, latDeg, windKt]) => ({
            timeMs: atHour(hours!),
            lonDeg: lonDeg!,
            latDeg: latDeg!,
            windKt: windKt!,
          })),
        ),
      })),
    },
  };
}
