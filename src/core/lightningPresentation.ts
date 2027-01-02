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

import { normalizeAstronomyPathColorCss } from "./astronomyOverlayStrokeAppearance";

export const DEFAULT_LIGHTNING_COLOR_RGB = "#fff04a";

export type LightningPresentation = { color: string };

export function normalizeLightningPresentation(raw: unknown): LightningPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { color: normalizeAstronomyPathColorCss(o.color, DEFAULT_LIGHTNING_COLOR_RGB) };
}
