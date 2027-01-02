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

import { expect, it } from "vitest";
import { FLOW_KINDS, FLOW_STEPS, flowAt } from "./flow";
import type { NumberField } from "./numberField";

const everywhere = (ms: number): NumberField => ({
  width: 4,
  height: 3,
  step: 0.01,
  values: new Int16Array(12).fill(Math.round(ms * 100)),
});

it("tells how fast it is and where it goes", () => {
  const at = (east: number, north: number) =>
    flowAt({ east: everywhere(east), north: everywhere(north) }, 10, 20);
  expect(at(0, 5).toDeg).toBeCloseTo(0);
  expect(at(5, 0).toDeg).toBeCloseTo(90);
  expect(Math.abs(at(0, -5).toDeg)).toBeCloseTo(180);
  expect(at(-5, 0).toDeg).toBeCloseTo(-90);
  expect(at(3, 4).speedMs).toBeCloseTo(5);
});

it("has colors for ever faster ones, and those of the jet stream start where it does", () => {
  for (const kind of FLOW_KINDS) {
    const speeds = FLOW_STEPS[kind].map(({ fromMs }) => fromMs);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
  }
  expect(FLOW_STEPS.jetStream[0]!.fromMs * 3.6).toBeCloseTo(110);
  expect(FLOW_STEPS.seaCurrents[0]!.fromMs).toBeLessThan(FLOW_STEPS.wind[0]!.fromMs);
});
