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

/** Maps of the sea recorded from NASA GIBS, for the scenarios of the sea. Open data. */

import type { SeaKind } from "../core/seaInColor";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { paintSea } from "../lifecycle/seaImage";
import { recordedColorMap } from "./recordedColorMap";
import recordedIce from "./seaIceScenario.png?inline";
import recordedAnomaly from "./seaTemperatureAnomalyScenario.png?inline";
import recordedTemperature from "./seaTemperatureScenario.png?inline";

const DAY_MS = Date.UTC(2026, 11, 31);
export const SEA_SCENARIO_UTC = "2026-12-31T15:00:00.000Z";

const RECORDED: Readonly<Record<SeaKind, string>> = {
  seaTemperature: recordedTemperature,
  seaTemperatureAnomaly: recordedAnomaly,
  seaIce: recordedIce,
};

export function buildSeaScenarioViews(
  kinds: readonly SeaKind[],
): readonly PreparedEquirectRasterView[] {
  return kinds.map((kind) =>
    recordedColorMap(kind, RECORDED[kind], DAY_MS, (source) => paintSea(kind, source)),
  );
}
