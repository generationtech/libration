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

import type { SatelliteGroupId } from "../core/satellitesPresentation";
import { readSatelliteOrbits, type SatelliteOrbits } from "../lifecycle/satelliteArchive";
import recorded from "./satellitesScenario.json";

/** Orbits as CelesTrak gave them, most of them measured on this day. */
export const SATELLITES_SCENARIO_UTC = "2027-01-01T18:00:00.000Z";

export function buildSatellitesScenario(group: SatelliteGroupId): SatelliteOrbits {
  return { orbits: readSatelliteOrbits(recorded[group].join("\n")), origin: "fixture" };
}
