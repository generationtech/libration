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

import type { AirQualityView } from "../lifecycle/airQualityArchive";
import recorded from "./airQualityScenario.json";

export const AIR_QUALITY_SCENARIO_UTC = "2027-01-02T03:30:00.000Z";

/** The air at great cities, recorded from Open-Meteo for one step of three hours. */
export function buildAirQualityScenario(): AirQualityView {
  return {
    fromMs: Date.parse("2027-01-02T03:00:00.000Z"),
    stepMs: 3 * 3_600_000,
    steps: 1,
    series: recorded.map(({ name, lonDeg, latDeg, us, european }) => ({
      place: { name, lonDeg, latDeg, isPin: false },
      parts: { us: Int16Array.from(us), european: Int16Array.from(european) },
    })),
    origin: "fixture",
  };
}
