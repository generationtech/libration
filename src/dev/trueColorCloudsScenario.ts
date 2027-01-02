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
/** Two pictures joined from what five satellites saw, recorded for the `true-color-clouds` scenario. */

import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { TRUE_COLOR_CLOUDS_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import day from "./trueColorCloudsDayScenario.webp?inline";
import night from "./trueColorCloudsNightScenario.webp?inline";

/** Five minutes after the pictures were taken. */
export const TRUE_COLOR_CLOUDS_SCENARIO_UTC = "2026-12-30T14:05:00.000Z";

export function buildTrueColorCloudsScenarioView(): PreparedEquirectRasterView {
  const validTimeMs = Date.parse("2026-12-30T14:00:00.000Z");
  return {
    sourceId: TRUE_COLOR_CLOUDS_SOURCE_ID,
    versionId: "true-color-clouds-recorded",
    src: day,
    nightSrc: night,
    validTimeMs,
    acquiredAtMs: validTimeMs,
    freshness: "ready",
    contentType: "image/webp",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}
