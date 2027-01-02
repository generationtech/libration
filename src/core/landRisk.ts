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
/**
 * How dry the land is, as two risks: that a fire would spread, and that a drought harms crops. Both
 * come in a few classes, each a step of its grid.
 *
 * Fire danger is the Fire Weather Index, in the classes of the European fire information service:
 * up to 11.2, 21.3, 38, 50, 70, and beyond.
 */

import type { Rgba } from "./precipitationColor";
import { stepAt, type StepGrid } from "./stepGrid";

export const LAND_RISK_KINDS = ["fireDanger", "drought"] as const;
/** Also the id of its scene layer. */
export type LandRiskKind = (typeof LAND_RISK_KINDS)[number];

export type LandRiskStep = Readonly<{ name: string; color: Rgba }>;

/** From the least to the most. Each is darker than the one before it. */
export const LAND_RISK_STEPS: Readonly<Record<LandRiskKind, readonly LandRiskStep[]>> = {
  fireDanger: [
    { name: "Low", color: [255, 246, 170, 0] },
    { name: "Moderate", color: [255, 240, 140, 0.6] },
    { name: "High", color: [255, 196, 60, 0.85] },
    { name: "Very high", color: [245, 128, 32, 0.95] },
    { name: "Extreme", color: [214, 44, 32, 1] },
    { name: "Very extreme", color: [122, 12, 52, 1] },
  ],
  drought: [
    { name: "Low", color: [232, 196, 240, 0.8] },
    { name: "Medium", color: [186, 110, 214, 0.95] },
    { name: "High", color: [104, 30, 140, 1] },
  ],
};

export type LandRiskGrid = StepGrid<LandRiskKind>;

const TEXTS: Readonly<Record<LandRiskKind, (name: string) => string>> = {
  fireDanger: (name) => `${name} fire danger`,
  drought: (name) => `${name} risk that drought harms crops`,
};

/** What the layers that are drawn say about the land at a place, a line for each that says something. */
export function describeLandRisk(
  grids: readonly LandRiskGrid[],
  place: { readonly lonDeg: number; readonly latDeg: number },
): readonly string[] {
  return grids.flatMap((grid) => {
    const step = stepAt(grid, place);
    const known = step === null ? undefined : LAND_RISK_STEPS[grid.kind][step];
    return known === undefined ? [] : [TEXTS[grid.kind](known.name)];
  });
}
