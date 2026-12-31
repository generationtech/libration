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

/** Whether an aurora forecast may be shown at a time, and what the Config panel says about it. */

import type { DynamicSourceLifecycleState } from "./dynamicLifecycleTypes";
import type { PreparedScalarGridView } from "./dynamicScalarGridMaterializer";

/** Beyond this the aurora has moved on. A new forecast is up to an hour ahead. */
const FARTHEST_FORECAST_MS = 90 * 60 * 1000;

export type AuroraStatus = {
  readonly hint: "loading" | "unavailable" | "shown" | "recorded";
  readonly forecastTimeMs: number | null;
};

export function mayShowAurora(view: PreparedScalarGridView, productUtcMs: number): boolean {
  return (
    (view.origin === "live" || view.devAllowFixturePaint === true) &&
    Math.abs(view.validTimeMs - productUtcMs) <= FARTHEST_FORECAST_MS
  );
}

export function resolveAuroraStatus(
  view: PreparedScalarGridView | null,
  productUtcMs: number,
  state: DynamicSourceLifecycleState,
): AuroraStatus {
  if (view && mayShowAurora(view, productUtcMs)) {
    const hint = view.origin === "live" ? "shown" : "recorded";
    return { hint, forecastTimeMs: view.validTimeMs };
  }
  const hint = state === "idle" || state === "loading" ? "loading" : "unavailable";
  return { hint, forecastTimeMs: null };
}

export function auroraStatusCopy({ hint, forecastTimeMs }: AuroraStatus): string {
  switch (hint) {
    case "loading":
      return "Loading the aurora forecast.";
    case "unavailable":
      return "The aurora forecast cannot be reached, so none is shown.";
    case "recorded":
      return "A recorded aurora forecast, not a live one.";
    case "shown":
      return `Aurora forecast for ${new Date(forecastTimeMs ?? 0).toISOString().slice(11, 16)} UTC.`;
  }
}
