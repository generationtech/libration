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

/**
 * The sea in color: how warm it is, how much warmer or colder than usual, and how much ice covers
 * it. A value is kept as a step of one byte, as finely as the source tells values apart.
 */

import type { Rgba } from "./precipitationColor";

export const SEA_KINDS = ["seaTemperature", "seaTemperatureAnomaly", "seaIce"] as const;
/** Also the id of its scene layer. */
export type SeaKind = (typeof SEA_KINDS)[number];

/** A sea has less ice than this where it counts as open. */
export const ICE_EDGE_PERCENT = 15;
/** Nearer to usual than this is not worth a color. */
const USUAL_WITHIN_C = 0.25;

const TEMPERATURE_STEP_C = 0.15;
const ANOMALY_STEP_C = 0.1;
const MOST_ANOMALY_C = 3;

/** How many steps each kind has. The first and the last of a temperature stand for all beyond. */
export const SEA_STEPS: Readonly<Record<SeaKind, number>> = {
  seaTemperature: 215,
  seaTemperatureAnomaly: 62,
  seaIce: 101,
};

type Stop = readonly [value: number, color: Rgba];

/** Warmer is always lighter. Usual water and open water are left clear. */
export const SEA_COLOR_STOPS: Readonly<Record<SeaKind, readonly Stop[]>> = {
  seaTemperature: [
    [0, [30, 32, 92, 1]],
    [7, [66, 48, 146, 1]],
    [14, [132, 58, 160, 1]],
    [20, [198, 76, 128, 1]],
    [25, [240, 120, 84, 1]],
    [29, [252, 184, 88, 1]],
    [32, [255, 240, 170, 1]],
  ],
  seaTemperatureAnomaly: [
    [-3, [36, 84, 220, 1]],
    [-1.5, [84, 164, 250, 0.9]],
    [-0.6, [160, 212, 255, 0.55]],
    [-USUAL_WITHIN_C, [150, 205, 255, 0]],
    [USUAL_WITHIN_C, [255, 214, 150, 0]],
    [0.6, [255, 206, 140, 0.55]],
    [1.5, [250, 146, 64, 0.9]],
    [3, [198, 36, 46, 1]],
  ],
  seaIce: [
    [0, [176, 214, 238, 0]],
    [ICE_EDGE_PERCENT - 0.01, [176, 214, 238, 0]],
    [ICE_EDGE_PERCENT, [176, 214, 238, 0.5]],
    [100, [250, 253, 255, 1]],
  ],
};

/** The middle of a step, in degrees Celsius or percent. */
export function seaValue(kind: SeaKind, step: number): number {
  switch (kind) {
    case "seaTemperature":
      return Math.max(0, (step - 0.5) * TEMPERATURE_STEP_C);
    case "seaTemperatureAnomaly": {
      const value = (step - 0.5) * ANOMALY_STEP_C - MOST_ANOMALY_C;
      return Math.min(MOST_ANOMALY_C, Math.max(-MOST_ANOMALY_C, value));
    }
    case "seaIce":
      return step;
  }
}

export function seaColor(kind: SeaKind, value: number): Rgba {
  const stops = SEA_COLOR_STOPS[kind];
  const above = stops.findIndex(([at]) => value < at);
  if (above === 0) return stops[0]![1];
  if (above < 0) return stops[stops.length - 1]![1];
  const [lowAt, low] = stops[above - 1]!;
  const [highAt, high] = stops[above]!;
  const part = (value - lowAt) / (highAt - lowAt);
  const mix = (i: 0 | 1 | 2 | 3) => low[i] + (high[i] - low[i]) * part;
  return [mix(0), mix(1), mix(2), mix(3)];
}

/** The steps all over the world, from 180° W and 90° N on. Each is one more than its number; 0 is none. */
export type SeaGrid = Readonly<{
  kind: SeaKind;
  width: number;
  height: number;
  steps: Uint8Array;
}>;

/** The step at a place, or null on land and where nothing is known. */
export function seaStepAt(
  { width, height, steps }: SeaGrid,
  { lonDeg, latDeg }: { readonly lonDeg: number; readonly latDeg: number },
): number | null {
  const east = (((lonDeg + 180) % 360) + 360) % 360;
  const column = Math.min(width - 1, Math.floor((east / 360) * width));
  const row = Math.min(height - 1, Math.max(0, Math.floor(((90 - latDeg) / 180) * height)));
  const step = steps[row * width + column] ?? 0;
  return step === 0 ? null : step - 1;
}

export type SeaText = Readonly<{ name: string; details: readonly string[] }>;

/** What the layers that are drawn say about the sea at a place; null where they say nothing. */
export function describeSea(
  grids: readonly SeaGrid[],
  place: { readonly lonDeg: number; readonly latDeg: number },
): SeaText | null {
  let name: string | null = null;
  const details: string[] = [];
  for (const grid of grids) {
    const step = seaStepAt(grid, place);
    if (step === null) continue;
    switch (grid.kind) {
      case "seaTemperature":
        name = temperatureText(step);
        break;
      case "seaTemperatureAnomaly":
        details.push(anomalyText(step));
        break;
      case "seaIce":
        if (step >= ICE_EDGE_PERCENT) details.push(`Ice covers ${step}% of the sea here`);
        break;
    }
  }
  return name === null && details.length === 0 ? null : { name: name ?? "Sea", details };
}

function temperatureText(step: number): string {
  if (step === 0) return "Sea below 0 °C (32 °F)";
  if (step === SEA_STEPS.seaTemperature - 1) return "Sea 32 °C (90 °F) or warmer";
  const celsius = seaValue("seaTemperature", step);
  return `Sea ${celsius.toFixed(1)} °C (${Math.round(celsius * 1.8 + 32)} °F)`;
}

function anomalyText(step: number): string {
  const celsius = seaValue("seaTemperatureAnomaly", step);
  // Rounded first, so that both units say the same.
  const size = Number(Math.abs(celsius).toFixed(1));
  if (size < USUAL_WITHIN_C) return "About as warm as usual";
  const isBeyond = step === 0 || step === SEA_STEPS.seaTemperatureAnomaly - 1;
  const amount = `${size.toFixed(1)} °C (${(size * 1.8).toFixed(1)} °F)`;
  return `${isBeyond ? `At least ${amount}` : amount} ${celsius > 0 ? "warmer" : "colder"} than usual`;
}
