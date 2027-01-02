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

/** The floods GDACS listed for one day, for the `floods` scenario. */

import type { FloodAlert } from "../core/floods";
import type { PreparedPointFeaturesView } from "../lifecycle/dynamicPointFeaturesMaterializer";
import { FLOODS_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";

export const FLOODS_SCENARIO_UTC = "2021-07-28T12:00:00.000Z";
const DAY_MS = 86_400_000;

export function buildFloodsScenarioView(): PreparedPointFeaturesView {
  const validTimeMs = Date.parse(FLOODS_SCENARIO_UTC);
  return {
    sourceId: FLOODS_SOURCE_ID,
    versionId: "floods-recorded",
    features: RECORDED.map(([id, lonDeg, latDeg, alert, first, last, country]) => ({
      id: `gdacs-${id}`,
      lonDeg,
      latDeg,
      validTimeMs: Date.parse(first),
      properties: { countries: [country], alert, endMs: Date.parse(last) + DAY_MS, page: null },
    })),
    validTimeMs,
    acquiredAtMs: validTimeMs,
    freshness: "ready",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}

/** Number of the event, longitude, latitude, alert, first day, last day, country. */
const RECORDED: readonly (readonly [number, number, number, FloodAlert, string, string, string])[] = [
  [1100977, 77.7198, 31.2396, "red", "2021-07-24", "2021-10-01", "India"],
  [1101018, 5.6511, 9.9326, "green", "2021-07-27", "2021-08-20", "Nigeria"],
  [1100960, -82.9908, 35.5456, "green", "2021-07-14", "2021-08-18", "United States"],
  [1100993, 5.016, 45.5109, "green", "2021-07-24", "2021-08-16", "France"],
  [1101009, 9.3045, 46.0766, "green", "2021-07-27", "2021-08-07", "Italy"],
  [1100990, -103.4105, 25.5427, "green", "2021-07-21", "2021-08-06", "Mexico"],
  [1101013, 122.7312, 12.7503, "green", "2021-07-27", "2021-08-03", "Philippines"],
  [1100981, 4.6667, 50.6403, "green", "2021-07-24", "2021-08-02", "Belgium"],
  [1101004, 2.8263, 16.6517, "green", "2021-07-21", "2021-08-02", "Mali"],
  [1101002, -61.2613, 10.443, "green", "2021-07-28", "2021-07-31", "Trinidad and Tobago"],
  [1101010, 71.3145, 35.4833, "orange", "2021-07-28", "2021-07-31", "Afghanistan"],
  [1101015, 14.1342, 11.0484, "green", "2021-07-26", "2021-07-31", "Cameroon"],
  [1100932, 112.5453, 37.87, "red", "2021-06-20", "2021-07-30", "China"],
  [1101014, 98.9954, 17.1054, "green", "2021-07-27", "2021-07-29", "Thailand"],
  [1100995, 92.04, 21.1659, "green", "2021-07-26", "2021-07-28", "Bangladesh"],
  [1100997, 72.9758, 33.6939, "green", "2021-07-11", "2021-07-28", "Pakistan"],
];
