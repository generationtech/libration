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

import type { PreparedPointFeaturesView } from "../lifecycle/dynamicPointFeaturesMaterializer";
import type { DynamicPointFeature } from "../lifecycle/dynamicSnapshotTypes";
import { USGS_EARTHQUAKES_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import recorded from "./earthquakesMonthScenario.json";

export const EARTHQUAKES_MONTH_SCENARIO_UTC = "2027-01-01T22:00:00.000Z";

/** The numbers of one earthquake in the file. */
const PER_EARTHQUAKE = 5;

/** What USGS said of the larger ones, by their place in the list. */
const known: Readonly<Record<string, Readonly<Record<string, unknown>>>> = recorded.known;

export function buildEarthquakesMonthScenarioView(): PreparedPointFeaturesView {
  const untilMs = Date.parse(EARTHQUAKES_MONTH_SCENARIO_UTC);
  const features: DynamicPointFeature[] = [];
  for (let i = 0; i * PER_EARTHQUAKE < recorded.earthquakes.length; i++) {
    const [lon, lat, depthKm, magnitude, minutes] = recorded.earthquakes.slice(
      i * PER_EARTHQUAKE,
      (i + 1) * PER_EARTHQUAKE,
    ) as [number, number, number, number, number];
    const validTimeMs = untilMs - minutes * 60_000;
    features.push({
      id: `recorded-${i}`,
      lonDeg: lon / 100,
      latDeg: lat / 100,
      depthKm,
      validTimeMs,
      properties: { mag: magnitude / 10, time: validTimeMs, type: "earthquake", ...known[i] },
    });
  }
  return {
    sourceId: USGS_EARTHQUAKES_SOURCE_ID,
    versionId: "earthquakes-month-dev",
    features,
    validTimeMs: untilMs,
    acquiredAtMs: untilMs,
    freshness: "ready",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}
