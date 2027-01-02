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

export const EQUIRECTANGULAR_RASTER_KIND = "equirectangularRaster" as const;

import type { BaseMapPresentationConfig } from "../config/baseMapPresentation";
import type { RasterDetail } from "../core/rasterDetail";
import type { ColorMapGrid } from "../core/colorMaps";
import type { NumberField } from "../core/numberField";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";
import { isOverlayReadabilityHints } from "./overlayReadabilityHints";

/**
 * Renderer-facing payload for a full-viewport equirectangular raster (static URL).
 * Loaded and drawn by the canvas backend; layers only describe the reference.
 */
export interface EquirectangularRasterPayload {
  kind: typeof EQUIRECTANGULAR_RASTER_KIND;
  src: string;
  /** Finer tiles of the same picture, drawn over it once the view is zoomed in far enough. */
  detail?: RasterDetail;
  /**
   * Normalized per-family display tuning (same for all month rasters in a month-aware family).
   * The canvas backend maps B/C/S to a CSS `filter` and applies γ in a pixel pass when γ ≠ 1;
   * it does not affect asset resolution.
   */
  presentation?: BaseMapPresentationConfig;
  /**
   * When true, the canvas backend reports a failed decode/network for `src` so the app can
   * exclude that URL from base map resolution (see `baseMapEquirectImageExclusions`).
   */
  emitLoadFailure?: true;
  /** Optional derived legibility hint for static overlays (merged into imageBlit cssFilter upstream). */
  readability?: OverlayReadabilityHints;
  /** What the picture shows at each place, where it is in steps, for a click on it. */
  colorMapGrid?: ColorMapGrid;
  /** Likewise, where it is of how warm the air is, in °C. */
  airTemperature?: NumberField;
}

export function isEquirectangularRasterPayload(
  data: unknown,
): data is EquirectangularRasterPayload {
  if (data === null || typeof data !== "object") return false;
  const o = data as Record<string, unknown>;
  if (o.kind !== EQUIRECTANGULAR_RASTER_KIND || typeof o.src !== "string") {
    return false;
  }
  if (o.readability !== undefined && !isOverlayReadabilityHints(o.readability)) {
    return false;
  }
  return true;
}
