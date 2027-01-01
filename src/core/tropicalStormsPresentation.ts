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
/** What the tropical storms overlay shows, as persisted on its scene layer. */

export const STORM_FORECAST_DAYS = [3, 5, 7, 10] as const;

export type StormForecastDays = (typeof STORM_FORECAST_DAYS)[number];

export type TropicalStormsPresentation = {
  /** The way each storm has come. */
  showTrack: boolean;
  /** Where the forecasters expect it to go. */
  showForecast: boolean;
  /** The path that each run of the ensemble gives it. */
  showRuns: boolean;
  /** How likely each place is to have a storm pass near. */
  showPlume: boolean;
  /** How far strong winds reach. */
  showReach: boolean;
  /** Storms that are not there yet. */
  showForming: boolean;
  /** At a past time, where each storm really went from there. */
  showOutcome: boolean;
  showLabels: boolean;
  /** How far ahead the runs and the plume go. */
  forecastDays: StormForecastDays;
};

export const DEFAULT_TROPICAL_STORMS_PRESENTATION: TropicalStormsPresentation = {
  showTrack: true,
  showForecast: true,
  showRuns: true,
  showPlume: true,
  showReach: true,
  showForming: true,
  showOutcome: true,
  showLabels: true,
  forecastDays: 7,
};

export function normalizeTropicalStormsPresentation(raw: unknown): TropicalStormsPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const defaults = DEFAULT_TROPICAL_STORMS_PRESENTATION;
  return {
    showTrack: o.showTrack !== false,
    showForecast: o.showForecast !== false,
    showRuns: o.showRuns !== false,
    showPlume: o.showPlume !== false,
    showReach: o.showReach !== false,
    showForming: o.showForming !== false,
    showOutcome: o.showOutcome !== false,
    showLabels: o.showLabels !== false,
    forecastDays:
      STORM_FORECAST_DAYS.find((days) => days === Number(o.forecastDays)) ?? defaults.forecastDays,
  };
}
