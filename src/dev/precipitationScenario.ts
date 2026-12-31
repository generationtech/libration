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

import { decodeCloudsPngRgba, encodeRgbaPng } from "../lifecycle/cloudsPng";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { PRECIPITATION_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import { paintPrecipitation } from "../lifecycle/precipitationImage";
import recordedImage from "./precipitationScenario.png?inline";

/** The start of the half hour of the image. */
export const PRECIPITATION_SCENARIO_UTC = "2026-12-30T19:30:00.000Z";

export function buildPrecipitationScenarioView(): PreparedEquirectRasterView {
  const validTimeMs = Date.parse(PRECIPITATION_SCENARIO_UTC);
  const recorded = atob(recordedImage.slice(recordedImage.indexOf(",") + 1));
  const decoded = decodeCloudsPngRgba(Uint8Array.from(recorded, (char) => char.charCodeAt(0)));
  if (decoded === null) throw new Error("precipitation scenario: unreadable image");
  const painted = paintPrecipitation(decoded, 1);
  const png = encodeRgbaPng(painted.width, painted.height, painted.rgba) ?? new Uint8Array();
  let binary = "";
  for (let i = 0; i < png.length; i += 0x8000) {
    binary += String.fromCharCode(...png.subarray(i, i + 0x8000));
  }
  return {
    sourceId: PRECIPITATION_SOURCE_ID,
    versionId: "precipitation-recorded",
    src: `data:image/png;base64,${btoa(binary)}`,
    validTimeMs,
    acquiredAtMs: validTimeMs,
    freshness: "ready",
    contentType: "image/png",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}
