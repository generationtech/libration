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

import type { LightningView } from "../lifecycle/lightningArchive";
import recorded from "./lightningScenario.json";

export const LIGHTNING_SCENARIO_UTC = "2027-01-02T05:30:00.000Z";

/** The numbers of one place in the file. */
const PER_PLACE = 3;

export function buildLightningScenario(): LightningView {
  return {
    pictures: recorded.pictures.map(({ takenAt, minutesOld, places }) => {
      const column = (which: number): Float32Array =>
        Float32Array.from(
          places.filter((_, i) => i % PER_PLACE === which),
          (hundredths) => hundredths / 100,
        );
      return {
        takenAtMs: Date.parse(takenAt),
        minutesOld,
        lonDeg: column(0),
        latDeg: column(1),
        strength: column(2),
      };
    }),
    satelliteMs: Date.parse(recorded.satellite),
    networkMs: Date.parse(recorded.network),
    partly: false,
    origin: "fixture",
  };
}
