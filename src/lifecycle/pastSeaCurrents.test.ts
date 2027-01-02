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
import { fieldValueAt } from "../core/numberField";
import {
  decodePastCurrent,
  PAST_CURRENTS_FROM_MS,
  PAST_CURRENTS_TO_MS,
  pastCurrentUrl,
} from "./pastSeaCurrents";

const WIDTH = 1440;
const HEIGHT = 721;

it("has a file for each day from 1993 to the end of 2023, and for no other", () => {
  const dayOf = (atMs: number) => pastCurrentUrl("uo", atMs)?.split("/").pop();
  expect(pastCurrentUrl("vo", PAST_CURRENTS_FROM_MS)).toMatch(/^https:.*\/res=0p25\/vo\/0\.0\.0\.0$/);
  expect(dayOf(PAST_CURRENTS_FROM_MS - 1)).toBeUndefined();
  expect(dayOf(Date.UTC(2005, 7, 29, 23, 59))).toBe("4623.0.0.0");
  expect(dayOf(PAST_CURRENTS_TO_MS - 1)).toBe("11321.0.0.0");
  expect(dayOf(PAST_CURRENTS_TO_MS)).toBeUndefined();
});

it("starts at the South Pole and at 0° east, and is still on land", () => {
  const size = WIDTH * HEIGHT * 4;
  const bytes = new Uint8Array(16 + size);
  const view = new DataView(bytes.buffer);
  bytes.set([2, 1, 0b00100010, 4]);
  [size, size, bytes.length].forEach((word, i) => view.setUint32(4 + i * 4, word, true));
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const [row, column] = [Math.floor(i / WIDTH), i % WIDTH];
    const latDeg = row / 4 - 90;
    // Faster to the north, and land from 90° east to 180°.
    const ms = column >= 360 && column < 720 ? NaN : latDeg / 100;
    view.setFloat32(16 + i * 4, ms, true);
  }
  const unit = { step: 0.001, zeroInSource: 0, oneInSource: 1, inGaps: 0 };
  const field = decodePastCurrent(bytes, unit);
  expect(field).toMatchObject({ width: WIDTH, height: HEIGHT });
  expect(fieldValueAt(field, 10, 60)).toBeCloseTo(0.6, 5);
  expect(fieldValueAt(field, -120, -45)).toBeCloseTo(-0.45, 5);
  expect(fieldValueAt(field, 120, 60)).toBe(0);
});
