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
/** Turns NASA's picture of the sea into one in this map's own colors, and into numbers. */

import { SEA_STEPS, seaColor, seaValue, type SeaGrid, type SeaKind } from "../core/seaInColor";
import { gibsSeaSteps } from "./gibsSeaColorMaps";
import type { RgbaImage } from "./precipitationImage";
import { paintSteps } from "./stepImage";

/** Recolors `source` in place. */
export function paintSea(kind: SeaKind, source: RgbaImage): SeaGrid {
  const colors = Array.from({ length: SEA_STEPS[kind] }, (_, step) =>
    seaColor(kind, seaValue(kind, step)),
  );
  return paintSteps(kind, source, gibsSeaSteps(kind), colors);
}
