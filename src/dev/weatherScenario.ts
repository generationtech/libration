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

import { GAP, type NumberField } from "../core/numberField";
import { waveFlowOf } from "../core/seaState";
import { isobarsOf, pressureCentersOf } from "../lifecycle/airPressureMap";
import { AIR_TEMPERATURE_SHADES, paintField, WAVE_HEIGHT_SHADES } from "../lifecycle/fieldImage";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { AIR_TEMPERATURE_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import type { FlowKind } from "../core/flow";
import type { AirPressureView, FlowView } from "../lifecycle/weatherArchive";
import { bytesAsDataUrl, readPngDataUrl } from "./recordedPng";
import recordedCurrents from "./seaCurrentsScenario.png?inline";
import recordedWaves from "./wavesScenario.png?inline";
import recorded from "./weatherScenario.png?inline";
import recordedWind from "./windScenario.png?inline";

export const WEATHER_SCENARIO_UTC = "2027-01-01T18:00:00.000Z";
const VALID_MS = Date.parse(WEATHER_SCENARIO_UTC);

/**
 * One pixel for each degree. Red holds the temperature in half degrees from −75 °C up. Green and
 * blue together hold the air pressure at sea level in tenths of a hectopascal.
 */
const recordedField = (step: number, valueOf: ValueOfPixel): NumberField =>
  channelOf(recorded, step, valueOf);

type ValueOfPixel = (red: number, green: number, blue: number) => number;

function channelOf(png: string, step: number, valueOf: ValueOfPixel): NumberField {
  const { width, height, rgba } = readPngDataUrl(png);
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
    src: bytesAsDataUrl(paintField(airTemperature, AIR_TEMPERATURE_SHADES)),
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
  return (flowViews[kind] ??= readFlow(kind));
}

/** The paths of the arrows are kept with the field, which must be the same in each frame. */
const flowViews: Partial<Record<FlowKind, FlowView>> = {};

function readFlow(kind: FlowKind): FlowView {
  switch (kind) {
    case "wind":
    case "jetStream":
      return readWind(kind);
    case "waves":
      return readWaves();
    case "seaCurrents":
      return readSeaCurrents();
  }
}

/** One pixel for each half degree: the speed eastward in red and northward in green, as for the wind. */
function readSeaCurrents(): FlowView {
  const east = channelOf(recordedCurrents, 0.02, (red) => red - 128);
  const north = channelOf(recordedCurrents, 0.02, (_, green) => green - 128);
  return { validTimeMs: VALID_MS, origin: "fixture", flow: { east, north }, gust: null };
}

/** One pixel for each degree: the height in red, where from in green, and the period in blue. */
function readWaves(): FlowView {
  const known = (red: number, value: number) => (red === 255 ? GAP : value);
  const height = channelOf(recordedWaves, 0.1, (red) => known(red, red));
  const from = channelOf(recordedWaves, 1.5, (red, green) => known(red, green));
  const period = channelOf(recordedWaves, 0.1, (red, _, blue) => known(red, blue));
  const src = bytesAsDataUrl(paintField(height, WAVE_HEIGHT_SHADES));
  return {
    validTimeMs: VALID_MS,
    origin: "fixture",
    flow: waveFlowOf(height, from),
    gust: null,
    waves: { src, height, period },
  };
}

function readWind(kind: "wind" | "jetStream"): FlowView {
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
