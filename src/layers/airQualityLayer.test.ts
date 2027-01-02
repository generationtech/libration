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

import { describe, expect, it } from "vitest";
import { createLayerRegistryFromConfig } from "../app/bootstrap";
import { DEFAULT_APP_CONFIG } from "../config/appConfig";
import {
  applyAirQualityPresentationToScene,
  applyLayerEnablementToScene,
} from "../config/v2/sceneConfig";
import type { AirQualityPresentation } from "../core/airQualityPresentation";
import { createTimeContext } from "../core/time";
import { AIR_QUALITY_SCENARIO_UTC, buildAirQualityScenario } from "../dev/airQualityScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { AIR_QUALITY_LAYER_ID } from "./airQualityLayer";
import { isAirQualityPayload } from "./airQualityPayload";

const view = buildAirQualityScenario();

function layerOf(enabled: boolean, patch: Partial<AirQualityPresentation> = {}) {
  const scene = applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { airQuality: enabled });
  return createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyAirQualityPresentationToScene(scene, patch),
  })
    .getActiveLayers()
    .find(({ id }) => id === AIR_QUALITY_LAYER_ID);
}

function readingsWith(patch: Partial<AirQualityPresentation>, views = [view]) {
  const { visible, data } = layerOf(true, patch)!.getState(
    createTimeContext(Date.parse(AIR_QUALITY_SCENARIO_UTC), 0, false, {
      dynamicDataLifecycle: {
        getPreparedAirQuality: () => views,
      } as unknown as DynamicDataLifecycleAttachment,
    }),
  );
  return { visible, readings: isAirQualityPayload(data) ? data.readings : [] };
}

describe("air quality layer", () => {
  it("is off until it is turned on, and is drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)!.type).toBe("vector");
  });

  it("shows nothing until the air is known", () => {
    expect(readingsWith({}, []).visible).toBe(false);
    expect(readingsWith({}).visible).toBe(true);
    expect(readingsWith({}).readings).toHaveLength(view.series.length);
  });

  it("follows the scale, and leaves out good air if asked", () => {
    const delhi = (scale: "us" | "european") =>
      readingsWith({ scale }).readings.find(({ place }) => place.name === "New Delhi")!.index;
    expect(delhi("us")).toBeGreaterThan(delhi("european"));
    const bad = readingsWith({ badOnly: true }).readings;
    expect(bad.length).toBeGreaterThan(0);
    expect(bad.every(({ index }) => index > 100)).toBe(true);
  });
});
