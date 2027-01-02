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

import type { ReactElement } from "react";
import { ICE_EDGE_PERCENT, SEA_COLOR_STOPS, type SeaKind } from "../../core/seaInColor";
import { ColorScaleKey, fahrenheit, withMinus, type ColorScale } from "./ColorScaleKey";

const signed = (amount: number): string => `${amount > 0 ? "+" : ""}${withMinus(amount)}`;

const WARMTHS = [0, 10, 20, 30];
const CHANGES = [-3, -2, -1, 0, 1, 2, 3];

const SCALES: Readonly<Record<SeaKind, ColorScale>> = {
  seaTemperature: {
    from: 0,
    to: 32,
    spoken: "from dark blue at 0 °C through purple and orange to pale yellow at 32 °C.",
    rows: [
      { unit: "°C", marks: WARMTHS.map((at) => [at, String(at)]) },
      { unit: "°F", marks: WARMTHS.map((at) => [at, String(fahrenheit(at))]) },
    ],
  },
  seaTemperatureAnomaly: {
    from: -3,
    to: 3,
    spoken: "blue where it is up to 3 °C colder than usual, clear where it is as usual, and orange to red where it is up to 3 °C warmer.",
    rows: [
      { unit: "°C", marks: CHANGES.map((at) => [at, signed(at)]) },
      { unit: "°F", marks: [-3, 0, 3].map((at) => [at, signed(at * 1.8)]) },
    ],
  },
  seaIce: {
    from: 0,
    to: 100,
    spoken: `clear below ${ICE_EDGE_PERCENT}%, then from pale blue to white at 100%.`,
    rows: [{ unit: "%", marks: [ICE_EDGE_PERCENT, 50, 100].map((at) => [at, String(at)]) }],
  },
};

/** What the colors of the sea mean. */
export function SeaKey({ kind }: { kind: SeaKind }): ReactElement {
  return <ColorScaleKey scale={SCALES[kind]} stops={SEA_COLOR_STOPS[kind]} />;
}
