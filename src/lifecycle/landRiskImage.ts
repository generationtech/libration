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
/** Turns Copernicus' pictures of fire danger and drought into this map's own colors, and into numbers. */

import { LAND_RISK_STEPS, type LandRiskGrid, type LandRiskKind } from "../core/landRisk";
import type { RgbaImage } from "./precipitationImage";
import { paintSteps, type StepOfColor } from "./stepImage";

/** The colors of the classes as the two services draw them, from the least to the most. */
export const COPERNICUS_COLORS: Readonly<Record<LandRiskKind, readonly number[]>> = {
  fireDanger: [0x9cffc0, 0xcde24e, 0xe6ac00, 0xd97010, 0xad060e, 0x3a0015],
  drought: [0xffff00, 0xffcd00, 0xff0000],
};

const stepsOf = (kind: LandRiskKind): StepOfColor =>
  new Map(COPERNICUS_COLORS[kind].map((color, step) => [color, step]));

const STEPS: Readonly<Record<LandRiskKind, StepOfColor>> = {
  fireDanger: stepsOf("fireDanger"),
  drought: stepsOf("drought"),
};

/** Recolors `source` in place. */
export function paintLandRisk(kind: LandRiskKind, source: RgbaImage): LandRiskGrid {
  return paintSteps(kind, source, STEPS[kind], LAND_RISK_STEPS[kind].map(({ color }) => color));
}
