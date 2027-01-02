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
import { AIR_TEMPERATURE_STOPS } from "../../core/airTemperature";
import { ColorScaleKey, fahrenheit, withMinus, type ColorScale } from "./ColorScaleKey";

const WARMTHS = [-40, -20, 0, 20, 40];

const SCALE: ColorScale = {
  from: -50,
  to: 50,
  spoken:
    "violet at −50 °C, blue at −20 °C, almost white at 0 °C, yellow at 10 °C, orange at 20 °C, red at 30 °C, and dark red at 50 °C.",
  rows: [
    { unit: "°C", marks: WARMTHS.map((at) => [at, withMinus(at)]) },
    { unit: "°F", marks: WARMTHS.map((at) => [at, withMinus(fahrenheit(at))]) },
  ],
};

/** What the colors of the air temperature mean. */
export function AirTemperatureKey(): ReactElement {
  return <ColorScaleKey scale={SCALE} stops={AIR_TEMPERATURE_STOPS} />;
}
