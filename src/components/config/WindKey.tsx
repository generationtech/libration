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
import { KMH_PER_MS, MPH_PER_MS, WIND_STEPS, type WindKind } from "../../core/wind";
import { ColorScaleKey } from "./ColorScaleKey";

/** What the colors of the arrows mean: a field for each step, and its first speed below where it starts. */
export function WindKey({ kind }: { kind: WindKind }): ReactElement {
  const steps = WIND_STEPS[kind];
  const marksIn = (perMs: number) =>
    steps.map(({ fromMs }, i) => [i, `${Math.round(fromMs * perMs)}`] as const);
  const speeds = steps.map(({ fromMs }) => Math.round(fromMs * KMH_PER_MS));
  return (
    <ColorScaleKey
      scale={{
        from: 0,
        to: steps.length,
        spoken: `almost white from ${speeds[0]} km/h, pale yellow from ${speeds[1]}, yellow from ${speeds[2]}, orange from ${speeds[3]}, red from ${speeds[4]}, and pink from ${speeds[5]}.`,
        rows: [
          { unit: "km/h", marks: marksIn(KMH_PER_MS) },
          { unit: "mph", marks: marksIn(MPH_PER_MS) },
        ],
      }}
      stops={steps.flatMap(({ color }, i) => [[i, color], [i + 1, color]] as const)}
    />
  );
}
