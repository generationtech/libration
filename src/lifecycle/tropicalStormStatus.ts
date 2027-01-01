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
/** What the Config panel says about the tropical storms. */

import { remember } from "../core/remember";
import { runsBetween, type StormRuns } from "../core/stormRuns";
import {
  stormAt,
  stormCategory,
  stormStrength,
  utcHour,
  type Storm,
} from "../core/tropicalStorms";
import type { ArchiveStatus } from "./productTimeArchive";
import type { TropicalStormsView } from "./tropicalStormArchive";

export type TropicalStormStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The storms at the time shown, as "Milton, category 5". */
  storms: string;
  /** How many more may form in the days to come. */
  formingCount: number;
  /** When the runs start from, or null without any. */
  runsFromMs: number | null;
  /** Whether the storms are from the bundled record, which has no forecasts. */
  isRecord: boolean;
}>;

const HOUR_MS = 3_600_000;

export function resolveTropicalStormStatus(
  view: TropicalStormsView | null,
  runs: StormRuns | null,
  archive: ArchiveStatus | null,
  forecastDays: number,
  productUtcMs: number,
): TropicalStormStatus {
  const hour = Math.floor(productUtcMs / HOUR_MS);
  return {
    hint: archive ?? (view ? "recorded" : "loading"),
    storms: view ? stormList(view.storms, hour) : "",
    formingCount: view && runs ? formingCount(runs, view.storms, hour, forecastDays) : 0,
    runsFromMs: runs && runs.startMs,
    isRecord: view?.isRecord ?? false,
  };
}

const stormList = remember((storms: readonly Storm[], hour: number): string =>
  storms
    .flatMap((storm) => {
      const at = stormAt(storm, hour * HOUR_MS);
      return at ? [{ name: storm.name, strength: stormStrength(at.windKt), windKt: at.windKt }] : [];
    })
    .sort((a, b) => b.windKt - a.windKt)
    .map(({ name, strength }) => {
      const category = stormCategory(strength);
      return category > 0 ? `${name}, category ${category}` : name;
    })
    .join("; "),
);

const formingCount = remember(
  (runs: StormRuns, storms: readonly Storm[], hour: number, days: number): number => {
    const fromMs = hour * HOUR_MS;
    const there = storms.flatMap((storm) => stormAt(storm, fromMs) ?? []);
    return runsBetween(runs, fromMs, fromMs + days * 24 * HOUR_MS, there).forming.length;
  },
);

export function tropicalStormStatusCopy(status: TropicalStormStatus): string {
  const { hint, storms, formingCount: forming, runsFromMs, isRecord } = status;
  switch (hint) {
    case "shown":
      return [
        storms === ""
          ? "There is no tropical storm anywhere in the world at the time shown."
          : `At the time shown: ${storms}.`,
        ...(forming > 0
          ? [`${forming} ${storms === "" ? "" : "more "}may form in the days after it.`]
          : []),
        ...(runsFromMs === null ? [] : [`The possible paths are from the forecast of ${utcHour(runsFromMs)}.`]),
        isRecord
          ? "From NOAA's record of past storms, without forecasts."
          : "Not a warning service: in danger, follow your local authorities.",
      ].join(" ");
    case "recorded":
      return "Recorded storms, not live ones.";
    case "loading":
      return "Loading tropical storms…";
    case "error":
      return "The list of tropical storms could not be read. Trying again shortly.";
    case "before":
      return "Tropical storms are on record from 1980 on, official forecasts from 2013 on, and possible paths from August 2023 on.";
    case "future":
      return "Tropical storms can be shown up to ten days ahead.";
    case "missing":
      return "Tropical storms are not known for this time.";
    case "fast":
      return "Time is running too fast to load tropical storms.";
  }
}
