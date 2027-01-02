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

/** An image recorded from NASA GIBS, for the `precipitation` scenario. Open data. */

import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { PRECIPITATION_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import { paintPrecipitation } from "../lifecycle/precipitationImage";
import { pngDataUrl, readPngDataUrl } from "./recordedPng";
import recordedImage from "./precipitationScenario.png?inline";

/** The start of the half hour of the image. */
export const PRECIPITATION_SCENARIO_UTC = "2026-12-30T19:30:00.000Z";

export function buildPrecipitationScenarioView(): PreparedEquirectRasterView {
  const validTimeMs = Date.parse(PRECIPITATION_SCENARIO_UTC);
  const painted = paintPrecipitation(readPngDataUrl(recordedImage), 1);
  return {
    sourceId: PRECIPITATION_SOURCE_ID,
    versionId: "precipitation-recorded",
    src: pngDataUrl(painted.width, painted.height, painted.rgba),
    validTimeMs,
    acquiredAtMs: validTimeMs,
    freshness: "ready",
    contentType: "image/png",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}
