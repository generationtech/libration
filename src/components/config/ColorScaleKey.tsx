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
import type { Rgba } from "../../core/precipitationColor";

export type ColorScale = Readonly<{
  from: number;
  to: number;
  /** What the key says to those who cannot see it. */
  spoken: string;
  rows: readonly Readonly<{ unit: string; marks: readonly (readonly [at: number, text: string])[] }>[];
}>;

export const fahrenheit = (celsius: number): number => Math.round(celsius * 1.8 + 32);
/** With a proper minus sign. */
export const withMinus = (amount: number): string => `${amount < 0 ? "−" : ""}${Math.abs(amount)}`;

/** What the colors of a layer mean, where they run from one into the next. */
export function ColorScaleKey({
  scale: { from, to, spoken, rows },
  stops,
}: {
  scale: ColorScale;
  stops: readonly (readonly [value: number, color: Rgba])[];
}): ReactElement {
  const percentAt = (value: number): number => ((value - from) / (to - from)) * 100;
  const gradient = stops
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
