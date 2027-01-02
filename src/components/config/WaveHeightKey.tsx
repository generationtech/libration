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
import { WAVE_HEIGHT_STOPS } from "../../core/seaState";
import { ColorScaleKey, type ColorScale } from "./ColorScaleKey";

const METERS = [0, 2, 4, 6, 8, 10, 12];
const METERS_PER_FOOT = 0.3048;
const FEET = [0, 10, 20, 30];

const SCALE: ColorScale = {
  from: 0,
  to: 12,
  spoken: "from dark blue where the sea is calm through green at 3.5 meters, yellow at 5, orange at 7, and red at 9 to purple at 12.",
  rows: [
    { unit: "m", marks: METERS.map((at) => [at, String(at)]) },
    { unit: "ft", marks: FEET.map((at) => [at * METERS_PER_FOOT, String(at)]) },
  ],
};

/** What the colors of the waves mean. */
export function WaveHeightKey(): ReactElement {
  return <ColorScaleKey scale={SCALE} stops={WAVE_HEIGHT_STOPS} />;
}
