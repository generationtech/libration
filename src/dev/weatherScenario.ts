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

/** The weather of one hour, recorded from a forecast of ECMWF, for its scenarios. */

import type { NumberField } from "../core/numberField";
import { isobarsOf, pressureCentersOf } from "../lifecycle/airPressureMap";
import { paintAirTemperature } from "../lifecycle/airTemperatureImage";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { AIR_TEMPERATURE_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import type { FlowKind } from "../core/flow";
import type { AirPressureView, FlowView } from "../lifecycle/weatherArchive";
import { bytesAsDataUrl, readPngDataUrl } from "./recordedPng";
import recorded from "./weatherScenario.png?inline";
import recordedWind from "./windScenario.png?inline";

export const WEATHER_SCENARIO_UTC = "2027-01-01T18:00:00.000Z";
const VALID_MS = Date.parse(WEATHER_SCENARIO_UTC);

/**
 * One pixel for each degree. Red holds the temperature in half degrees from −75 °C up. Green and
 * blue together hold the air pressure at sea level in tenths of a hectopascal.
 */
function recordedField(
  step: number,
  valueOf: (red: number, green: number, blue: number) => number,
): NumberField {
  const { width, height, rgba } = readPngDataUrl(recorded);
  const values = new Int16Array(width * height);
  for (let i = 0; i < values.length; i++) {
    values[i] = valueOf(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!);
  }
  return { width, height, step, values };
}

export function buildAirPressureScenario(): AirPressureView {
  const field = recordedField(0.1, (_, green, blue) => green * 256 + blue);
  return {
    validTimeMs: VALID_MS,
    origin: "fixture",
    isobars: isobarsOf(field),
    centers: pressureCentersOf(field),
    field,
  };
}

export function buildAirTemperatureScenarioView(): PreparedEquirectRasterView {
  const airTemperature = recordedField(0.5, (red) => red - 150);
  return {
    sourceId: AIR_TEMPERATURE_SOURCE_ID,
    versionId: "airTemperature-recorded",
    src: bytesAsDataUrl(paintAirTemperature(airTemperature)),
    validTimeMs: VALID_MS,
    acquiredAtMs: VALID_MS,
    freshness: "ready",
    contentType: "image/png",
    origin: "fixture",
    devAllowFixturePaint: true,
    airTemperature,
  };
}

/**
 * One pixel for each degree, the wind near the ground above and that of the jet stream below. Red holds
 * the speed eastward and green that northward, both from 128 up and down; blue holds the gusts.
 */
const WIND_HEIGHT = 181;
const WIND_STEP = { wind: 0.5, jetStream: 1 } as const;

export function buildFlowScenario(kind: FlowKind): FlowView {
  return (windViews[kind] ??= readWind(kind));
}

/** The paths of the arrows are kept with the field, which must be the same in each frame. */
const windViews: Partial<Record<FlowKind, FlowView>> = {};

function readWind(kind: FlowKind): FlowView {
  const { width, rgba } = readPngDataUrl(recordedWind);
  const first = kind === "wind" ? 0 : WIND_HEIGHT * width;
  const part = (channel: number, zero: number): NumberField => ({
    width,
    height: WIND_HEIGHT,
    step: WIND_STEP[kind],
    values: Int16Array.from(
      { length: WIND_HEIGHT * width },
      (_, i) => rgba[(first + i) * 4 + channel]! - zero,
    ),
  });
  return {
    validTimeMs: VALID_MS,
    origin: "fixture",
    flow: { east: part(0, 128), north: part(1, 128) },
    gust: kind === "wind" ? part(2, 0) : null,
  };
}
