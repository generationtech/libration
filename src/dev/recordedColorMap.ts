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
/** A recorded map of the sea or of dry land, painted as a live one is. */

import type { ColorMapGrid, ColorMapKind } from "../core/colorMaps";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { COLOR_MAP_SOURCE_IDS } from "../lifecycle/dynamicEquirectSourceCatalog";
import type { RgbaImage } from "../lifecycle/precipitationImage";
import { pngDataUrl, readPngDataUrl } from "./recordedPng";

export function recordedColorMap(
  kind: ColorMapKind,
  png: string,
  dayMs: number,
  paint: (source: RgbaImage) => ColorMapGrid,
): PreparedEquirectRasterView {
  const { width, height, rgba } = readPngDataUrl(png);
  const colorMapGrid = paint({ width, height, rgba });
  return {
    sourceId: COLOR_MAP_SOURCE_IDS[kind],
    versionId: `${kind}-recorded`,
    src: pngDataUrl(width, height, rgba),
    validTimeMs: dayMs,
    acquiredAtMs: dayMs,
    freshness: "ready",
    contentType: "image/png",
    origin: "fixture",
    devAllowFixturePaint: true,
    colorMapGrid,
  };
}
