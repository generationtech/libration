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

/** Where the Sun rises and sets, and where each twilight begins and ends. */

import type { LonLat } from "./greatCircle";
import {
  ASTRONOMICAL_TWILIGHT_HORIZON_OFFSET_DEG,
  CIVIL_TWILIGHT_HORIZON_OFFSET_DEG,
  NAUTICAL_TWILIGHT_HORIZON_OFFSET_DEG,
} from "./solarTwilight";
import { circleAround, type ViewingArea } from "./viewingArea";

const LINES = [
  { belowHorizonDeg: 0, dawn: "Sunrise", dusk: "Sunset" },
  { belowHorizonDeg: CIVIL_TWILIGHT_HORIZON_OFFSET_DEG, dawn: "Civil dawn", dusk: "Civil dusk" },
  { belowHorizonDeg: NAUTICAL_TWILIGHT_HORIZON_OFFSET_DEG, dawn: "Nautical dawn", dusk: "Nautical dusk" },
  {
    belowHorizonDeg: ASTRONOMICAL_TWILIGHT_HORIZON_OFFSET_DEG,
    dawn: "Astronomical dawn",
    dusk: "Astronomical dusk",
  },
] as const;

export type TwilightLine = {
  /** Where the Sun stands along the line. */
  readonly belowHorizonDeg: number;
  /** What the line is where morning comes, and where evening does. */
  readonly dawn: string;
  readonly dusk: string;
  /**
   * Where the Sun is lower than that: around the place opposite the Sun, with morning on its east side. The same
   * heights as those of the shading, without refraction, so that the lines lie on its edges.
   */
  readonly darker: ViewingArea;
};

export function oppositeOf({ lonDeg, latDeg }: LonLat): LonLat {
  return { lonDeg: lonDeg > 0 ? lonDeg - 180 : lonDeg + 180, latDeg: -latDeg };
}

/** From sunrise and sunset into the night. */
export function twilightLines(sun: LonLat): TwilightLine[] {
  const midnight = oppositeOf(sun);
  return LINES.map((line) => ({
    ...line,
    darker: circleAround(midnight, 90 - line.belowHorizonDeg, true),
  }));
}
