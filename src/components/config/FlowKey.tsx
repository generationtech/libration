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
import { KMH_PER_MS, MPH_PER_MS, FLOW_STEPS, type FlowKind } from "../../core/flow";
import { ColorScaleKey } from "./ColorScaleKey";

/** The sea flows so slowly that it takes a decimal. */
const speedText = (speed: number): string => (speed < 10 ? speed.toFixed(1) : `${Math.round(speed)}`);

type KeyKind = Exclude<FlowKind, "waves">;

/** What the steps look like, for those who cannot see them. */
const COLORS: Readonly<Record<KeyKind, readonly string[]>> = {
  wind: ["almost white", "pale yellow", "yellow", "orange", "red", "pink"],
  jetStream: ["almost white", "pale yellow", "yellow", "orange", "red", "pink"],
  seaCurrents: ["gray blue", "turquoise", "green", "yellow", "orange", "red"],
};

/** What the colors of the arrows mean: a field for each step, and its first speed below where it starts. */
export function FlowKey({ kind }: { kind: KeyKind }): ReactElement {
  const steps = FLOW_STEPS[kind];
  const marksIn = (perMs: number) =>
    steps.map(({ fromMs }, i) => [i, speedText(fromMs * perMs)] as const);
  const [first, ...others] = steps.map(({ fromMs }, i) => ({
    color: COLORS[kind][i]!,
    from: speedText(fromMs * KMH_PER_MS),
  }));
  return (
    <ColorScaleKey
      scale={{
        from: 0,
        to: steps.length,
        spoken: `${first!.color} from ${first!.from} km/h, ${others.map(({ color, from }, i) => `${i === others.length - 1 ? "and " : ""}${color} from ${from}`).join(", ")}.`,
        rows: [
          { unit: "km/h", marks: marksIn(KMH_PER_MS) },
          { unit: "mph", marks: marksIn(MPH_PER_MS) },
        ],
      }}
      stops={steps.flatMap(({ color }, i) => [[i, color], [i + 1, color]] as const)}
    />
  );
}
