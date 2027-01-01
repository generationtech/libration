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
import { createTimeContext } from "../core/time";
import {
  DEFAULT_EARTHQUAKE_PRESENTATION,
  EARTHQUAKE_DEPTH_RGB,
  type EarthquakePresentation,
} from "../core/earthquakePresentation";
import { buildEarthquakesMonthScenarioView } from "../dev/earthquakesMonthScenario";
import { createDynamicPointFeaturesOverlayLayer } from "./dynamicPointFeaturesOverlayLayer";
import { DEFAULT_APP_CONFIG, type AppConfig } from "../config/appConfig";
import {
  buildDefaultSceneConfig,
  normalizeSceneConfig,
  isSceneLayerEnabled,
} from "../config/v2/sceneConfig";
import { planSceneStackComposition } from "../config/sceneStackComposition";
import { createLayerRegistryFromConfig } from "../app/bootstrap";
import { runtimeIdForDynamicPointFeaturesSceneLayer } from "../layers/dynamicPointFeaturesOverlayLayer";
import { createDynamicDataLifecycleHost, USGS_EARTHQUAKES_SOURCE_ID } from "../lifecycle";
import { buildDynamicPointFeaturesRenderPlan } from "../renderer/renderPlan/sceneDynamicPointFeaturesPlan";
import {
  DYNAMIC_POINT_FEATURES_KIND,
  isDynamicPointFeaturesPayload,
  type DynamicPointFeaturesPayload,
} from "../layers/dynamicPointFeaturesPayload";

describe("DLC-2 SceneConfig + composition + registry + RenderPlan", () => {
  it("normalizes earthquakes with durable dynamicPointFeatures sourceId", () => {
    const scene = normalizeSceneConfig(
      {
        version: 1,
        layers: [
          {
            id: "earthquakes",
            enabled: true,
            source: {
              kind: "dynamicPointFeatures",
              sourceId: "Usgs-Earthquakes-V1",
            },
          },
        ],
      },
    );
    const row = scene.layers.find((l) => l.id === "earthquakes");
    expect(row).toBeDefined();
    expect(row!.enabled).toBe(true);
    expect(row!.source).toEqual({
      kind: "dynamicPointFeatures",
      sourceId: USGS_EARTHQUAKES_SOURCE_ID,
      parameters: {
        minMagnitude: "2.5",
        maxAge: "24h",
        showLabels: true,
        labelMinMagnitude: "4",
        earthquakesOnly: true,
        showLabelOnHover: true,
        fadeWithAge: true,
        colorBy: "depth",
      },
    });
    expect(isSceneLayerEnabled(scene, "earthquakes")).toBe(true);
  });

  it("default stack includes earthquakes disabled with catalog sourceId", () => {
    const scene = buildDefaultSceneConfig();
    const row = scene.layers.find((l) => l.id === "earthquakes");
    expect(row).toBeDefined();
    expect(row!.enabled).toBe(false);
    expect(row!.source).toEqual({
      kind: "dynamicPointFeatures",
      sourceId: USGS_EARTHQUAKES_SOURCE_ID,
      parameters: {
        minMagnitude: "2.5",
        maxAge: "24h",
        showLabels: true,
        labelMinMagnitude: "4",
        earthquakesOnly: true,
        showLabelOnHover: true,
        fadeWithAge: true,
        colorBy: "depth",
      },
    });
  });

  it("composition includes earthquakes when enabled", () => {
    const scene = buildDefaultSceneConfig({
      earthquakes: true,
    });
    const plan = planSceneStackComposition(scene);
    expect(plan.overlays.some((o) => o.layerId === "earthquakes")).toBe(true);
  });

  it("registry registers dynamic point-features runtime id when enabled", () => {
    const layers = { earthquakes: true };
    const config: AppConfig = {
      ...DEFAULT_APP_CONFIG,
      scene: buildDefaultSceneConfig(layers),
    };
    const registry = createLayerRegistryFromConfig(config);
    const id = runtimeIdForDynamicPointFeaturesSceneLayer("earthquakes");
    expect(registry.getLayers().some((l) => l.id === id)).toBe(true);
  });

  it("RenderPlan emits path2d discs for magnitude-scaled markers", () => {
    const payload: DynamicPointFeaturesPayload = {
      kind: DYNAMIC_POINT_FEATURES_KIND,
      features: [
        { id: "eq-1", lonDeg: -120, latDeg: 35, magnitude: 4.5, label: "M 4.5" },
        { id: "eq-2", lonDeg: 140, latDeg: 38, magnitude: 5.2 },
      ],
    };
    const plan = buildDynamicPointFeaturesRenderPlan({
      viewportWidthPx: 800,
      viewportHeightPx: 400,
      layerOpacity: 1,
      payload,
    });
    expect(plan.items.some((i) => i.kind === "path2d")).toBe(true);
    expect(plan.items.some((i) => i.kind === "text" && i.text === "M 4.5")).toBe(
      true,
    );
  });

  it("draws a month with the newest on top, fading with age and colored by depth", () => {
    const now = Date.UTC(2027, 0, 1);
    const DAY = 24 * 60 * 60 * 1000;
    const quake = (id: string, lonDeg: number, depthKm: number, days: number) => ({
      id,
      lonDeg,
      latDeg: 0,
      depthKm,
      validTimeMs: now - days * DAY,
      properties: { mag: 6, time: now - days * DAY, type: "earthquake" },
    });
    const view = {
      ...buildEarthquakesMonthScenarioView(),
      features: [quake("new", -60, 10, 0), quake("old", 0, 400, 30), quake("mid", 60, 100, 15)],
    };
    const draw = (look: Partial<EarthquakePresentation>) => {
      const layer = createDynamicPointFeaturesOverlayLayer({
        sceneLayerId: "earthquakes",
        sourceId: USGS_EARTHQUAKES_SOURCE_ID,
        presentation: { ...DEFAULT_EARTHQUAKE_PRESENTATION, maxAge: "30d", ...look },
      });
      const { data } = layer.getState(
        createTimeContext(now, 0, false, {
          dynamicDataLifecycle: {
            ...createDynamicDataLifecycleHost({}).attachForProductInstant(now),
            getPreparedPointFeatures: () => view,
          },
        }),
      );
      if (!isDynamicPointFeaturesPayload(data)) throw new Error("no earthquakes");
      const plan = buildDynamicPointFeaturesRenderPlan({
        viewportWidthPx: 800,
        viewportHeightPx: 400,
        layerOpacity: 1,
        payload: data,
      });
      return {
        ids: data.features.map(({ id }) => id),
        rings: plan.items.flatMap((i) => (i.kind === "path2d" && i.stroke ? [i.stroke] : [])),
      };
    };
    const { ids, rings } = draw({});
    expect(ids).toEqual(["old", "mid", "new"]);
    const alpha = (color: string) => Number(/([\d.]+)\)$/.exec(color)?.[1]);
    expect(rings.map((color) => color.replace(/, [\d.]+\)$/, ""))).toEqual([
      `rgba(${EARTHQUAKE_DEPTH_RGB.deep}`,
      `rgba(${EARTHQUAKE_DEPTH_RGB.intermediate}`,
      `rgba(${EARTHQUAKE_DEPTH_RGB.shallow}`,
    ]);
    expect(alpha(rings[0]!)).toBeLessThan(alpha(rings[1]!));
    expect(alpha(rings[1]!)).toBeLessThan(alpha(rings[2]!));
    expect(new Set(draw({ colorBy: "plain", fadeWithAge: false }).rings).size).toBe(1);
  });
});
