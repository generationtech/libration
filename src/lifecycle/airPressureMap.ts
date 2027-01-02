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

/** Makes the lines, highs, and lows of a weather map out of the field of air pressure. */

import {
  ISOBAR_STEP_HPA,
  type Isobar,
  type PressureCenter,
} from "../core/airPressure";
import { gridContours } from "../core/gridContours";
import { gridPeaks } from "../core/gridPeaks";
import { createMapLine, type MapLine } from "../core/mapLine";
import { fieldValueAt, type NumberField } from "../core/numberField";
import { smoothGrid } from "../core/smoothGrid";

/** Evens out what mountains do to the numbers, and keeps storms. */
const SMOOTHED_DEG = 1.25;
/** Steps of the grid that the lines are drawn through. */
const LINE_GRID_DEG = 0.5;
/** A smaller loop than this is a speck. */
const LEAST_LOOP_DEG = 4;
/** With less than one line around it, a center is not worth a letter. */
const LEAST_PROMINENCE_HPA = ISOBAR_STEP_HPA;
/** How far from its place on the evened map the true middle of a center is looked for. */
const CENTER_REACH_DEG = 2;

export function isobarsOf(field: NumberField): Isobar[] {
  const grid = smoothGrid(field, SMOOTHED_DEG, thinningTo(field, LINE_GRID_DEG));
  let least = Infinity;
  let most = -Infinity;
  for (const value of grid.values) {
    least = Math.min(least, value);
    most = Math.max(most, value);
  }
  const isobars: Isobar[] = [];
  for (
    let hPa = Math.ceil(least / ISOBAR_STEP_HPA) * ISOBAR_STEP_HPA;
    hPa <= most;
    hPa += ISOBAR_STEP_HPA
  ) {
    const lines = gridContours(grid, hPa).map(createMapLine).filter(isLargeEnough);
    if (lines.length > 0) isobars.push({ hPa, lines });
  }
  return isobars;
}

function isLargeEnough({ bounds }: MapLine): boolean {
  return Math.max(bounds.east - bounds.west, bounds.north - bounds.south) >= LEAST_LOOP_DEG;
}

/** Highs and lows, those with the most in them first. */
export function pressureCentersOf(field: NumberField): PressureCenter[] {
  const grid = smoothGrid(field, SMOOTHED_DEG, thinningTo(field, 1));
  const centers = (["high", "low"] as const).flatMap((kind) => {
    const sign = kind === "high" ? 1 : -1;
    return gridPeaks(grid, sign, LEAST_PROMINENCE_HPA).map((peak) => ({
      kind,
      ...trueMiddle(field, peak, sign),
    }));
  });
  const USUAL_HPA = 1013;
  return centers.sort((a, b) => Math.abs(b.hPa - USUAL_HPA) - Math.abs(a.hPa - USUAL_HPA));
}

/** Evening out fills a deep low, so its place and its number come from the field itself. */
function trueMiddle(
  field: NumberField,
  { lonDeg, latDeg }: Readonly<{ lonDeg: number; latDeg: number }>,
  sign: 1 | -1,
): Omit<PressureCenter, "kind"> {
  const stepDeg = 180 / (field.height - 1);
  const reachEastDeg = CENTER_REACH_DEG / Math.max(0.2, Math.cos((latDeg * Math.PI) / 180));
  let best = { lonDeg, latDeg, hPa: fieldValueAt(field, lonDeg, latDeg) };
  for (let south = -CENTER_REACH_DEG; south <= CENTER_REACH_DEG; south += stepDeg) {
    const lat = latDeg + south;
    if (Math.abs(lat) > 90) continue;
    for (let east = -reachEastDeg; east <= reachEastDeg; east += stepDeg) {
      const hPa = fieldValueAt(field, lonDeg + east, lat);
      if (sign * (hPa - best.hPa) > 0) best = { lonDeg: lonDeg + east, latDeg: lat, hPa };
    }
  }
  return { ...best, lonDeg: ((best.lonDeg + 540) % 360) - 180 };
}

/** A coarse field is taken as it is. */
function thinningTo({ height }: NumberField, stepDeg: number): number {
  return Math.max(1, Math.round((stepDeg * (height - 1)) / 180));
}
