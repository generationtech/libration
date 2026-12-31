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
import {
  PRECIPITATION_STOPS,
  type PrecipitationKind,
} from "../../core/precipitationColor";

const KINDS: readonly (readonly [PrecipitationKind, string])[] = [
  ["rain", "Rain"],
  ["snow", "Snow"],
];
const MARKS = [0.1, 1, 10, 50];
const LEAST = MARKS[0]!;
const MOST = MARKS[MARKS.length - 1]!;

const percentAt = (mmPerHour: number): number =>
  (Math.log(mmPerHour / LEAST) / Math.log(MOST / LEAST)) * 100;

/** What the colours of rain and snow mean. */
export function PrecipitationKey(): ReactElement {
  return (
    <div
      className="config-precipitation-key"
      role="img"
      aria-label="Color key: from faint at 0.1 millimeters an hour to bright at 50."
    >
      {KINDS.map(([kind, label]) => (
        <div key={kind} className="config-precipitation-key__row">
          <span>{label}</span>
          <span
            className="config-precipitation-key__bar"
            style={{ backgroundImage: `linear-gradient(to right, ${gradientStops(kind)})` }}
          />
        </div>
      ))}
      <div className="config-precipitation-key__row">
        <span>mm/h</span>
        <span className="config-precipitation-key__marks">
          {MARKS.map((mark) => (
            <span key={mark} style={{ left: `${percentAt(mark)}%` }}>
              {mark}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

function gradientStops(kind: PrecipitationKind): string {
  return PRECIPITATION_STOPS[kind]
    .map(([rate, color]) => `rgba(${color.join(", ")}) ${percentAt(rate).toFixed(1)}%`)
    .join(", ");
}
