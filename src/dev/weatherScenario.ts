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
import { paintAirTemperature } from "../lifecycle/airTemperatureImage";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import { AIR_TEMPERATURE_SOURCE_ID } from "../lifecycle/dynamicEquirectSourceCatalog";
import { bytesAsDataUrl, readPngDataUrl } from "./recordedPng";
import recorded from "./weatherScenario.png?inline";

export const WEATHER_SCENARIO_UTC = "2027-01-01T18:00:00.000Z";
const VALID_MS = Date.parse(WEATHER_SCENARIO_UTC);

/**
 * One pixel for each degree. Red holds the temperature in half degrees from −75 °C up. Green and
 * blue together hold the air pressure at sea level in tenths of a hectopascal.
 */
function recordedAirTemperature(): NumberField {
  const { width, height, rgba } = readPngDataUrl(recorded);
  const values = new Int16Array(width * height);
  for (let i = 0; i < values.length; i++) values[i] = rgba[i * 4]! - 150;
  return { width, height, step: 0.5, values };
}

export function buildAirTemperatureScenarioView(): PreparedEquirectRasterView {
  const airTemperature = recordedAirTemperature();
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
