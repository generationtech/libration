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
/** The layers that are one colored map of the world for each day or ten days. */

import { LAND_RISK_KINDS, type LandRiskGrid, type LandRiskKind } from "./landRisk";
import { SEA_KINDS, type SeaGrid, type SeaKind } from "./seaInColor";

export type ColorMapKind = SeaKind | LandRiskKind;
export const COLOR_MAP_KINDS: readonly ColorMapKind[] = [...SEA_KINDS, ...LAND_RISK_KINDS];

/** The start of the day, or of the ten days or so of a map of drought, that an instant is in. */
export function colorMapStartMs(kind: ColorMapKind, utcMs: number): number {
  const at = new Date(utcMs);
  const day = at.getUTCDate();
  const first = kind !== "drought" ? day : day < 11 ? 1 : day < 21 ? 11 : 21;
  return Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), first);
}

export type ColorMapGrid = SeaGrid | LandRiskGrid;

export function isSeaKind(kind: ColorMapKind): kind is SeaKind {
  return (SEA_KINDS as readonly ColorMapKind[]).includes(kind);
}

export function isSeaGrid(grid: ColorMapGrid): grid is SeaGrid {
  return isSeaKind(grid.kind);
}
