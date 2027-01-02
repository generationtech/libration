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
/** Maps of fire danger and drought recorded from Copernicus, for their scenarios. */

import type { LandRiskKind } from "../core/landRisk";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { paintLandRisk } from "../lifecycle/landRiskImage";
import recordedDrought from "./droughtScenario.png?inline";
import recordedFireDanger from "./fireDangerScenario.png?inline";
import { recordedColorMap } from "./recordedColorMap";

export const LAND_RISK_SCENARIO_UTC = "2024-07-25T15:00:00.000Z";

const RECORDED: Readonly<Record<LandRiskKind, Readonly<{ png: string; dayMs: number }>>> = {
  fireDanger: { png: recordedFireDanger, dayMs: Date.UTC(2024, 6, 25) },
  drought: { png: recordedDrought, dayMs: Date.UTC(2024, 6, 21) },
};

export function buildLandRiskScenarioView(kind: LandRiskKind): PreparedEquirectRasterView {
  const { png, dayMs } = RECORDED[kind];
  return recordedColorMap(kind, png, dayMs, (source) => paintLandRisk(kind, source));
}
