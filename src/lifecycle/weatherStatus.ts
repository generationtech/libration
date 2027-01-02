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

/** What the Config panel says about the layers of the weather. */

import type { ArchiveStatus } from "./productTimeArchive";
import type { WeatherMapKind } from "./weatherKinds";

export type WeatherStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The time of what is shown; null when nothing is. */
  timeMs: number | null;
  /** When the forecast started that it is from; null when it is from none. */
  runMs: number | null;
  /** Whole hours from that time to the one shown. Negative where it is later. */
  hoursBehind: number;
}>;

/** Null where the layer is off. */
export type WeatherStatuses = Readonly<Record<WeatherMapKind, WeatherStatus | null>>;

export const NO_WEATHER_STATUSES: WeatherStatuses = {
  airTemperature: null,
  airPressure: null,
  wind: null,
  jetStream: null,
  waves: null,
  seaCurrents: null,
};

type WeatherView = Readonly<{ validTimeMs: number; forecastRunMs?: number; origin?: string }>;

/** Nearer than this, what is shown passes for that of the time shown. */
const NEAR_HOURS = 3;

export function resolveWeatherStatus(
  view: WeatherView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): WeatherStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, timeMs: null, runMs: null, hoursBehind: 0 };
  }
  return {
    hint: view.origin === "fixture" ? "recorded" : "shown",
    timeMs: view.validTimeMs,
    runMs: view.forecastRunMs ?? null,
    hoursBehind: Math.trunc((productUtcMs - view.validTimeMs) / 3_600_000),
  };
}

/** Of those, the ones that there are many of. */
const MANY: ReadonlySet<WeatherMapKind> = new Set(["waves", "seaCurrents"]);

const NAMES: Readonly<Record<WeatherMapKind, string>> = {
  airTemperature: "air temperature",
  airPressure: "air pressure",
  wind: "wind",
  jetStream: "jet stream",
  waves: "waves",
  seaCurrents: "sea currents",
};

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
const dayFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const at = (ms: number): string => `${timeFormat.format(ms)} UTC on ${dayFormat.format(ms)}`;

export function weatherStatusCopy(kind: WeatherMapKind, status: WeatherStatus): string {
  const { hint, timeMs, runMs, hoursBehind } = status;
  const name = NAMES[kind];
  const Name = `${name[0]!.toUpperCase()}${name.slice(1)}`;
  const isOrAre = MANY.has(kind) ? "are" : "is";
  switch (hint) {
    case "shown": {
      const hours = Math.abs(hoursBehind);
      const apart =
        hours < NEAR_HOURS ? "" : `, ${hours} hours ${hoursBehind > 0 ? "before" : "after"} the time shown`;
      if (kind === "seaCurrents" && runMs === null) {
        return `${Name} on ${dayFormat.format(timeMs ?? 0)}, as the mean of that day. From GLORYS12.`;
      }
      const run = runMs === null ? " From ERA5." : ` From the forecast of ${at(runMs)}.`;
      return `${Name} at ${at(timeMs ?? 0)}${apart}.${run}`;
    }
    case "recorded":
      return `${Name} from a recorded forecast, not a new one.`;
    case "loading":
      return `Loading the ${name}…`;
    case "error":
      return `The ${name} could not be read. Trying again shortly.`;
    case "missing":
      if (kind === "seaCurrents") {
        return `${Name} are not known for this time. Neither of their two sources has January 1 to November 12, 2024.`;
      }
      return MANY.has(kind)
        ? `${Name} are not known for this time.`
        : `There is no ${name} for this time.`;
    case "before":
      return `${Name} ${isOrAre} known from ${kind === "seaCurrents" ? 1993 : 1940} on.`;
    case "future":
      return `${Name} ${isOrAre} forecast for the next nine days, and no further.`;
    case "fast":
      return `${Name} ${isOrAre} not shown at this speed.`;
  }
}
