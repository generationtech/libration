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

/** The wind in words: near the ground, and where the jet stream is. */

import { directionWord } from "./directionWord";
import { flowAt, KMH_PER_MS, MPH_PER_MS, type FlowField } from "./flow";
import { fieldValueAt, type NumberField } from "./numberField";

/** Slower than this it has no direction worth telling. */
const CALM_MS = 0.5;

const speedText = (speedMs: number): string =>
  `${Math.round(speedMs * KMH_PER_MS)} km/h (${Math.round(speedMs * MPH_PER_MS)} mph)`;

export function windText(
  kind: "wind" | "jetStream",
  field: FlowField,
  gust: NumberField | null,
  lonDeg: number,
  latDeg: number,
): string {
  const { speedMs, toDeg } = flowAt(field, lonDeg, latDeg);
  const name = kind === "wind" ? "Wind" : "Wind 10 km up";
  // Wind goes by where it comes from.
  const wind =
    speedMs < CALM_MS
      ? `${name}: almost none`
      : `${name} ${speedText(speedMs)} from the ${directionWord(toDeg + 180)}`;
  const gustMs = gust === null ? 0 : fieldValueAt(gust, lonDeg, latDeg);
  return gustMs > speedMs ? `${wind}, gusts of ${speedText(gustMs)}` : wind;
}
