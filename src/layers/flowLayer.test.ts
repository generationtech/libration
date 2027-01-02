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
import { applyLayerEnablementToScene, applyFlowPresentationToScene } from "../config/v2/sceneConfig";
import { createTimeContext } from "../core/time";
import { FLOW_KINDS, type FlowKind } from "../core/flow";
import { buildFlowScenario, WEATHER_SCENARIO_UTC } from "../dev/weatherScenario";
import type { DynamicDataLifecycleAttachment } from "../lifecycle";
import { isFlowPayload } from "./flowPayload";

const NAMES = ["Waves", "Wind", "Jet stream", "Daily sea currents"];
/** In the order they are drawn. */
const layersWith = (enabled: boolean, isMoving = true) => {
  const scene = FLOW_KINDS.reduce(
    (base, kind) => applyFlowPresentationToScene(base, kind, { isMoving }),
    applyLayerEnablementToScene(
      DEFAULT_APP_CONFIG.scene,
      Object.fromEntries(FLOW_KINDS.map((kind) => [kind, enabled])),
    ),
  );
  return createLayerRegistryFromConfig({ ...DEFAULT_APP_CONFIG, scene })
    .getActiveLayers()
    .filter(({ name }) => NAMES.includes(name));
};
const timeWith = (known: readonly FlowKind[], motionMs: number | null) =>
  createTimeContext(Date.parse(WEATHER_SCENARIO_UTC), 0, false, {
    motionMs,
    dynamicDataLifecycle: {
      getPreparedFlow: (kind: FlowKind) => (known.includes(kind) ? buildFlowScenario(kind) : null),
    } as unknown as DynamicDataLifecycleAttachment,
  });
const payloadsAt = (...[layers, time]: [ReturnType<typeof layersWith>, ReturnType<typeof timeWith>]) =>
  layers.map((layer) => layer.getState(time).data).filter(isFlowPayload);

describe("the layers of what flows", () => {
  it("are off until they are turned on, and are drawn as overlays, the jet stream above the wind", () => {
    expect(layersWith(false)).toEqual([]);
    const layers = layersWith(true).sort((a, b) => a.zIndex - b.zIndex);
    expect(layers.map(({ name, type }) => [name, type])).toEqual([
      ["Waves", "vector"],
      ["Daily sea currents", "vector"],
      ["Wind", "vector"],
      ["Jet stream", "vector"],
    ]);
  });

  it("each show their own, once it is known", () => {
    const shown = (...known: FlowKind[]) =>
      layersWith(true)
        .filter((layer) => layer.getState(timeWith(known, 5)).visible)
        .map(({ name }) => name);
    expect(shown()).toEqual([]);
    expect(shown("jetStream")).toEqual(["Jet stream"]);
    expect(shown("seaCurrents")).toEqual(["Daily sea currents"]);
    const payloads = payloadsAt(layersWith(true), timeWith(FLOW_KINDS, 5));
    const of = (kind: FlowKind) => payloads.find((payload) => payload.kind === kind)!;
    expect(of("wind")).toMatchObject({ motionMs: 5 });
    expect(of("wind").gust).not.toBeNull();
    expect(of("wind")).not.toHaveProperty("waves");
    expect(of("jetStream").flow).toBe(buildFlowScenario("jetStream").flow);
    expect(of("waves").waves).toBe(buildFlowScenario("waves").waves);
  });

  it("stand still when they are set to, or when nothing is to move", () => {
    const motions = (layers: ReturnType<typeof layersWith>, motionMs: number | null) =>
      payloadsAt(layers, timeWith(FLOW_KINDS, motionMs)).map((payload) => payload.motionMs);
    expect(new Set(motions(layersWith(true, false), 5))).toEqual(new Set([null]));
    expect(new Set(motions(layersWith(true), null))).toEqual(new Set([null]));
  });
});
