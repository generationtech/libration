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
  applyLayerEnablementToScene,
  applyTropicalStormsPresentationToScene,
} from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import type { TropicalStormsPresentation } from "../core/tropicalStormsPresentation";
import { buildTropicalStormsScenario, TROPICAL_STORMS_SCENARIO_UTC } from "../dev/tropicalStormsScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { TROPICAL_STORMS_LAYER_ID } from "./tropicalStormsLayer";
import { isTropicalStormsPayload } from "./tropicalStormsPayload";

const HOUR = 3_600_000;
const THEN = Date.parse(TROPICAL_STORMS_SCENARIO_UTC);
const recorded = buildTropicalStormsScenario();

const layerOf = (enabled: boolean, presentation: Partial<TropicalStormsPresentation> = {}) =>
  createLayerRegistryFromConfig({
    ...DEFAULT_APP_CONFIG,
    scene: applyTropicalStormsPresentationToScene(
      applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { tropicalStorms: enabled }),
      presentation,
    ),
  })
    .getActiveLayers()
    .find(({ id }) => id === TROPICAL_STORMS_LAYER_ID);
const timeAt = (utcMs: number, { storms = true, runs = true, isRecord = false } = {}) =>
  createTimeContext(utcMs, 0, false, {
    dynamicDataLifecycle: {
      getPreparedStorms: () => (storms ? { ...recorded.storms, isRecord } : null),
      getPreparedStormRuns: () => (runs ? recorded.runs : null),
    } as unknown as DynamicDataLifecycleAttachment,
  });
const stateOf = (
  layer: ReturnType<typeof layerOf>,
  time: ReturnType<typeof timeAt> = timeAt(THEN),
) => {
  const { visible, data } = layer!.getState(time);
  if (!isTropicalStormsPayload(data)) throw new Error("not storms");
  return { visible, ...data };
};

describe("tropical storms layer", () => {
  it("is off until it is turned on, and drawn as an overlay", () => {
    expect(layerOf(false)).toBeUndefined();
    expect(layerOf(true)?.type).toBe("vector");
  });

  it("holds the storms of the time shown, how they came, and how they may go", () => {
    const { visible, storms, forming, runs, plume, credit } = stateOf(layerOf(true));
    expect(visible).toBe(true);
    expect(storms.map(({ storm }) => storm.name).sort()).toEqual(["Barijat", "Leslie", "Milton"]);
    expect(forming).toHaveLength(2);
    expect(runs.flat().length).toBeGreaterThan(150);
    expect(plume).not.toBeNull();
    expect(credit).toBe("Storms: GDACS · © 2024 ECMWF, CC BY 4.0");
    const { at, past, forecast, outcome } = storms.find(({ storm }) => storm.name === "Milton")!;
    for (const end of [past[past.length - 1], forecast[0], outcome[0]]) {
      expect(end?.lonDeg).toBeCloseTo(at.lonDeg);
      expect(end?.latDeg).toBeCloseTo(at.latDeg);
    }
  });

  it("credits the record of past storms when they are from there", () => {
    const { credit } = stateOf(layerOf(true), timeAt(THEN, { runs: false, isRecord: true }));
    expect(credit).toBe("Storms: NOAA IBTrACS");
  });

  it("leaves out what is turned off", () => {
    const layer = layerOf(true, {
      showRuns: false,
      showPlume: false,
      showForming: false,
      showTrack: false,
      showForecast: false,
      showOutcome: false,
    });
    const { storms, forming, runs, plume, credit } = stateOf(layer);
    expect([forming, runs, plume]).toEqual([[], [], null]);
    expect(storms[0]).toMatchObject({ past: [], forecast: [], days: [], outcome: [] });
    expect(credit).toBe("Storms: GDACS");
  });

  it("has no paths of storms that may form once those are off", () => {
    const count = (showForming: boolean) => stateOf(layerOf(true, { showForming })).runs.flat().length;
    expect(count(false)).toBeLessThan(count(true));
  });

  it("looks ahead as far as is set", () => {
    const span = (forecastDays: 3 | 10) =>
      Math.max(
        ...stateOf(layerOf(true, { forecastDays })).runs.flat().map(({ lonLat }) => lonLat[0]!.length),
      );
    expect(span(3)).toBeLessThan(span(10));
  });

  it("is hidden while nothing is loaded, and shows each source without the other", () => {
    const layer = layerOf(true);
    expect(stateOf(layer, timeAt(THEN, { storms: false, runs: false })).visible).toBe(false);
    expect(stateOf(layer, timeAt(THEN, { storms: false })).runs.flat().length).toBeGreaterThan(0);
    expect(stateOf(layer, timeAt(THEN, { runs: false })).storms).toHaveLength(3);
  });

  it("does the slow work again only when it is due", () => {
    const layer = layerOf(true);
    const first = stateOf(layer);
    const next = stateOf(layer, timeAt(THEN + 1_000));
    expect(next.plume).toBe(first.plume);
    expect(next.runs).toBe(first.runs);
    expect(next.storms).toBe(first.storms);
    expect(stateOf(layer, timeAt(THEN + 2 * HOUR)).plume).not.toBe(first.plume);
  });

  it("turns the signs slowly, however fast time runs", () => {
    const layer = layerOf(true);
    expect(stateOf(layer).turn).toBe(0);
    const turn = stateOf(layer, timeAt(THEN + 24 * HOUR)).turn;
    expect(turn).toBeGreaterThan(0);
    expect(turn).toBeLessThan(0.1);
  });
});
