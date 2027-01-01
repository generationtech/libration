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

import type { FireSightings } from "../core/wildfires";
import type { WildfiresView } from "../lifecycle/wildfireArchive";
import recorded from "./wildfiresScenario.json";

export const WILDFIRES_SCENARIO_UTC = "2024-09-10T16:00:00.000Z";

/** The numbers of one fire in the file. */
const PER_FIRE = 4;

export function buildWildfiresScenario(): WildfiresView {
  const untilMinute = Date.parse(WILDFIRES_SCENARIO_UTC) / 60_000;
  const column = (which: number): number[] =>
    recorded.fires.filter((_, i) => i % PER_FIRE === which);
  const day: FireSightings = {
    lonDeg: Float32Array.from(column(0), (hundredths) => hundredths / 100),
    latDeg: Float32Array.from(column(1), (hundredths) => hundredths / 100),
    powerMw: Float32Array.from(column(2)),
    minute: Int32Array.from(column(3), (minute) => untilMinute + minute),
  };
  return { days: [day], origin: "fixture" };
}
