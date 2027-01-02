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

type Scale = Readonly<{
  from: number;
  to: number;
  /** What the key says to those who cannot see it. */
  spoken: string;
  rows: readonly Readonly<{ unit: string; marks: readonly (readonly [at: number, text: string])[] }>[];
}>;

const fahrenheit = (celsius: number): string => String(Math.round(celsius * 1.8 + 32));
const signed = (amount: number): string =>
  `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${Math.abs(amount)}`;

const WARMTHS = [0, 10, 20, 30];
const CHANGES = [-3, -2, -1, 0, 1, 2, 3];

const SCALES: Readonly<Record<SeaKind, Scale>> = {
  seaTemperature: {
    from: 0,
    to: 32,
    spoken: "from dark blue at 0 °C through purple and orange to pale yellow at 32 °C.",
    rows: [
      { unit: "°C", marks: WARMTHS.map((at) => [at, String(at)]) },
      { unit: "°F", marks: WARMTHS.map((at) => [at, fahrenheit(at)]) },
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
  const { from, to, spoken, rows } = SCALES[kind];
  const percentAt = (value: number): number => ((value - from) / (to - from)) * 100;
  const gradient = SEA_COLOR_STOPS[kind]
    .map(([value, color]) => `rgba(${color.join(", ")}) ${percentAt(value).toFixed(2)}%`)
    .join(", ");
  return (
    <div className="config-color-key" role="img" aria-label={`Color key: ${spoken}`}>
      <div className="config-color-key__row">
        <span />
        <span
          className="config-color-key__bar"
          style={{ backgroundImage: `linear-gradient(to right, ${gradient})` }}
        />
      </div>
      {rows.map(({ unit, marks }) => (
        <div key={unit} className="config-color-key__row">
          <span>{unit}</span>
          <span className="config-color-key__marks">
            {marks.map(([at, text]) => (
              <span key={at} style={{ left: `${percentAt(at)}%` }}>
                {text}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
