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
import { applyLayerEnablementToScene, applyWindPresentationToScene } from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import { WIND_KINDS, type WindKind } from "../core/wind";
import { buildWindScenario, WEATHER_SCENARIO_UTC } from "../dev/weatherScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { isWindPayload } from "./windPayload";

const layersWith = (enabled: boolean, isMoving = true) => {
  const scene = WIND_KINDS.reduce(
    (base, kind) => applyWindPresentationToScene(base, kind, { isMoving }),
    applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { wind: enabled, jetStream: enabled }),
  );
  return createLayerRegistryFromConfig({ ...DEFAULT_APP_CONFIG, scene })
    .getActiveLayers()
    .filter(({ name }) => name === "Wind" || name === "Jet stream");
};
const timeWith = (known: readonly WindKind[], motionMs: number | null) =>
  createTimeContext(Date.parse(WEATHER_SCENARIO_UTC), 0, false, {
    motionMs,
    dynamicDataLifecycle: {
      getPreparedWind: (kind: WindKind) => (known.includes(kind) ? buildWindScenario(kind) : null),
    } as unknown as DynamicDataLifecycleAttachment,
  });
const payloadsAt = (...[layers, time]: [ReturnType<typeof layersWith>, ReturnType<typeof timeWith>]) =>
  layers.map((layer) => layer.getState(time).data).filter(isWindPayload);

describe("the layers of the wind", () => {
  it("are off until they are turned on, and are drawn as overlays, the jet stream above", () => {
    expect(layersWith(false)).toEqual([]);
    const layers = layersWith(true);
    expect(layers.map(({ name, type }) => [name, type])).toEqual([
      ["Wind", "vector"],
      ["Jet stream", "vector"],
    ]);
    expect(layers[1]!.zIndex).toBeGreaterThan(layers[0]!.zIndex);
  });

  it("each show their own wind, once it is known", () => {
    const shown = layersWith(true).map((layer) => layer.getState(timeWith(["jetStream"], 5)).visible);
    expect(shown).toEqual([false, true]);
    const [wind, jet] = payloadsAt(layersWith(true), timeWith(WIND_KINDS, 5));
    expect(wind).toMatchObject({ kind: "wind", motionMs: 5 });
    expect(wind!.gust).not.toBeNull();
    expect(jet!.wind).toBe(buildWindScenario("jetStream").wind);
  });

  it("stand still when they are set to, or when nothing is to move", () => {
    const motions = (layers: ReturnType<typeof layersWith>, motionMs: number | null) =>
      payloadsAt(layers, timeWith(WIND_KINDS, motionMs)).map((payload) => payload.motionMs);
    expect(motions(layersWith(true, false), 5)).toEqual([null, null]);
    expect(motions(layersWith(true), null)).toEqual([null, null]);
  });
});
