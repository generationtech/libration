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

/** Where day and night meet today, and where they do on the days the seasons turn. */

import type { LonLat } from "./greatCircle";
import { oppositeOf } from "./twilightLines";
import { circleAround, sidesOfCircle } from "./viewingArea";

export type SeasonLineId = "juneSolstice" | "decemberSolstice" | "equinoxes" | "today";

export type SeasonLine = {
  readonly id: SeasonLineId;
  readonly name: string;
  /** Where the Sun rises and where it sets, as longitudes and latitudes in pairs, not wrapped. */
  readonly sunrise: Float64Array;
  readonly sunset: Float64Array;
};

/** Today's line is so near to another that one name does for both. The Sun's latitudes are this close. */
const SAME_LINE_DEG = 1.2;

const NAMES: Readonly<Record<SeasonLineId, string>> = {
  juneSolstice: "June solstice",
  decemberSolstice: "December solstice",
  equinoxes: "Equinoxes",
  today: "Today",
};

/**
 * All for the time of day shown, with the Sun over the same meridian. Both equinoxes share one line, which runs
 * from pole to pole. Today's comes last, to be drawn over the others.
 */
export function seasonLines(sun: LonLat, obliquityDeg: number): SeasonLine[] {
  const latitudes: readonly (readonly [SeasonLineId, number])[] = [
    ["juneSolstice", obliquityDeg],
    ["decemberSolstice", -obliquityDeg],
    ["equinoxes", 0],
  ];
  const isToday = (latDeg: number) => Math.abs(latDeg - sun.latDeg) < SAME_LINE_DEG;
  const near = latitudes.find(([, latDeg]) => isToday(latDeg));
  return [
    ...latitudes.map(([id, latDeg]) => lineOf(id, near?.[0] === id ? "" : NAMES[id], sun.lonDeg, latDeg)),
    lineOf("today", near ? `Today, near ${nearName(near[0])}` : NAMES.today, sun.lonDeg, sun.latDeg),
  ];
}

const nearName = (id: SeasonLineId): string => (id === "equinoxes" ? "an equinox" : `the ${NAMES[id]}`);

function lineOf(id: SeasonLineId, name: string, lonDeg: number, latDeg: number): SeasonLine {
  if (latDeg === 0) {
    return {
      id,
      name,
      sunrise: Float64Array.of(lonDeg - 90, 90, lonDeg - 90, -90),
      sunset: Float64Array.of(lonDeg + 90, 90, lonDeg + 90, -90),
    };
  }
  // The night lies around the place opposite the Sun, with morning on its east side.
  const { east, west } = sidesOfCircle(circleAround(oppositeOf({ lonDeg, latDeg }), 90, true));
  return { id, name, sunrise: east, sunset: west };
}
