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

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_APP_CONFIG } from "../config/appConfig";
import { factoryAppConfig, appConfigToV2, normalizeLibrationConfig } from "../config/v2/librationConfig";
import {
  applyEarthquakePresentationToScene,
  applyIssOrbitalPresentationToScene,
  applyLayerEnablementToScene,
  applyLunarEclipsePresentationToScene,
  applyMilkyWayPresentationToScene,
  applyPlanetaryObjectsPresentationToScene,
  applySolarEclipsePresentationToScene,
  buildDefaultSceneConfig,
  type SceneConfig,
  type SceneLayerInstance,
  type SceneContentId,
} from "../config/v2/sceneConfig";
import { DEFAULT_EARTHQUAKE_PRESENTATION } from "../core/earthquakePresentation";
import { applyEventPlayback } from "../core/eventPlayback/eventPlaybackConfig";
import { DEFAULT_ISS_ORBITAL_PRESENTATION } from "../core/issOrbitalPresentation";
import {
  DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE,
  DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE,
} from "../core/sceneIlluminationPresentationDefaults";
import { createTimeContext } from "../core/time";
import { isEquirectangularPolylinePayload } from "./equirectPolylinePayload";
import { isEquirectRegionOverlayPayload } from "./equirectRegionPayload";
import { isLunarGroundTrackPayload } from "./lunarGroundTrackPayload";
import { isLunarLocusPayload } from "./lunarLocusPayload";
import { createLayerFromSpec } from "./sceneLayerCreators";
import { planSceneLayers, resolveSceneOverlaySpec, sceneLayerPlansEqual } from "./sceneLayerPlan";
import type { Layer } from "./types";
import { isSolarShadingPayload } from "./solarShadingPayload";
import { isSublunarMarkerPayload } from "./sublunarMarkerPayload";
import { opticalLunarLibration } from "../core/lunarOpticalLibration";

function createOverlayLayer(...args: Parameters<typeof resolveSceneOverlaySpec>): Layer | null {
  const spec = resolveSceneOverlaySpec(...args);
  return spec ? createLayerFromSpec(spec) : null;
}

describe("scene overlay layers (source-driven)", () => {
  it("builds solar analemma from product and parameters, not from row id", () => {
    const inst: SceneLayerInstance = {
      id: "solarAnalemma",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "solarAnalemmaGroundTrack",
        parameters: { utcHour: 6 },
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 3, opacity: 0.4 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer?.id).toBe("layer.solarAnalemma.groundTrack");
    const time = createTimeContext(Date.UTC(2020, 0, 1, 0, 0, 0, 0), 0, false);
    const st = layer!.getState(time);
    expect(st.opacity).toBe(0.4);
    expect(isEquirectangularPolylinePayload(st.data)).toBe(true);
    if (isEquirectangularPolylinePayload(st.data)) {
      expect(st.data.closed).toBe(true);
      expect(st.data.points.length).toBe(366);
    }
  });

  it("follows the canonical time-of-day when analemma utcHour is unset", () => {
    const inst: SceneLayerInstance = {
      id: "solarAnalemma",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "solarAnalemmaGroundTrack",
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 3, opacity: 1 },
      DEFAULT_APP_CONFIG,
    );
    const dawn = Date.UTC(2026, 11, 21, 6, 0, 0, 0);
    const noon = Date.UTC(2026, 11, 21, 12, 0, 0, 0);
    const stDawn = layer!.getState(createTimeContext(dawn, 0, true));
    const stNoon = layer!.getState(createTimeContext(noon, 0, true));
    expect(isEquirectangularPolylinePayload(stDawn.data)).toBe(true);
    expect(isEquirectangularPolylinePayload(stNoon.data)).toBe(true);
    if (!isEquirectangularPolylinePayload(stDawn.data) || !isEquirectangularPolylinePayload(stNoon.data)) {
      return;
    }
    const d = new Date(dawn);
    const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
    const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const i = Math.round((dayStart - yearStart) / 86400000);
    expect(stDawn.data.points[i]!.lonDeg).not.toBeCloseTo(stNoon.data.points[i]!.lonDeg, 1);
  });

  it("passes normalized scene illumination defaults into solar shading payload", () => {
    const inst: SceneLayerInstance = {
      id: "solarShading",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: { kind: "derived", product: "solarDayNightShading" },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 0, opacity: 1 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer).not.toBeNull();
    const time = createTimeContext(Date.UTC(2020, 0, 1, 12, 0, 0, 0), 0, false);
    const st = layer!.getState(time);
    expect(isSolarShadingPayload(st.data)).toBe(true);
    if (isSolarShadingPayload(st.data)) {
      expect(st.data.moonlightMode).toBe(DEFAULT_SCENE_MOONLIGHT_PRESENTATION_MODE);
      expect(st.data.emissiveNightLightsMode).toBe(DEFAULT_SCENE_EMISSIVE_NIGHT_LIGHTS_PRESENTATION_MODE);
    }
  });

  it("builds solar eclipse live footprint from product parameters", () => {
    const inst: SceneLayerInstance = {
      id: "solarEclipse",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "solarEclipseLiveFootprint",
        parameters: { showCentralLine: true, showCentralBand: true, showPartialRegion: true },
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 3, opacity: 1 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer?.id).toBe("layer.solarEclipse.liveFootprint");
    const utc = Date.UTC(2024, 3, 8, 18, 17, 15, 0);
    const st = layer!.getState(createTimeContext(utc, 0, true));
    expect(isEquirectRegionOverlayPayload(st.data)).toBe(true);
  });

  it("builds lunar eclipse visibility from product parameters", () => {
    const inst: SceneLayerInstance = {
      id: "lunarEclipse",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "lunarEclipseVisibility",
        parameters: {
          showMoonEclipseShadow: true,
        },
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 3, opacity: 1 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer?.id).toBe("layer.lunarEclipse.visibility");
    const utc = Date.parse("2022-05-16T04:11:29.000Z");
    const st = layer!.getState(createTimeContext(utc, 0, true));
    expect(isEquirectRegionOverlayPayload(st.data)).toBe(true);
  });

  it("returns null for unknown derived product", () => {
    const inst: SceneLayerInstance = {
      id: "solarAnalemma",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: { kind: "derived", product: "noSuchProduct" },
    };
    expect(
      createOverlayLayer(inst, { zIndex: 1, opacity: 1 }, DEFAULT_APP_CONFIG),
    ).toBeNull();
  });

  it("builds lunar ground track from product and extent parameters", () => {
    const inst: SceneLayerInstance = {
      id: "lunarGroundTrack",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "sublunarGroundTrack",
        parameters: { pastHours: 6, futureHours: 12, pastColor: "#ff0000", futureColor: "#00aa00" },
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 4, opacity: 0.5 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer?.id).toBe("layer.lunarGroundTrack.sublunar");
    const time = createTimeContext(Date.UTC(2026, 8, 7, 16, 0, 0, 0), 0, true);
    const st = layer!.getState(time);
    expect(st.opacity).toBe(0.5);
    expect(isLunarGroundTrackPayload(st.data)).toBe(true);
    if (isLunarGroundTrackPayload(st.data)) {
      expect(st.data.pastColor).toBe("#ff0000");
      expect(st.data.futureColor).toBe("#00aa00");
    }
  });

  it("builds lunar locus from product sublunarLocus", () => {
    const inst: SceneLayerInstance = {
      id: "lunarLocus",
      family: "astronomy",
      type: "astronomyVector",
      enabled: true,
      order: 0,
      source: {
        kind: "derived",
        product: "sublunarLocus",
      },
    };
    const layer = createOverlayLayer(
      inst,
      { zIndex: 4, opacity: 0.7 },
      DEFAULT_APP_CONFIG,
    );
    expect(layer?.id).toBe("layer.lunarLocus.sublunar");
    const time = createTimeContext(Date.UTC(2026, 0, 16, 22, 0, 0, 0), 0, true);
    const st = layer!.getState(time);
    expect(st.opacity).toBe(0.7);
    expect(isLunarLocusPayload(st.data)).toBe(true);
    if (isLunarLocusPayload(st.data)) {
      expect(st.data.points.length).toBeGreaterThan(50);
    }
  });

  it("passes Moon appearance and independent path styles through payloads", () => {
    const config = {
      ...DEFAULT_APP_CONFIG,
      scene: {
        ...DEFAULT_APP_CONFIG.scene,
        layers: DEFAULT_APP_CONFIG.scene.layers.map((row) => {
          if (row.id === "sublunarMarker" && row.source.kind === "derived") {
            return {
              ...row,
              source: {
                ...row.source,
                parameters: {
                  ...row.source.parameters,
                  size: "large",
                  librationStyle: "crosshair",
                  librationColor: "#abcdef",
                },
              },
            };
          }
          if (row.id === "lunarLocus" && row.source.kind === "derived") {
            return {
              ...row,
              source: {
                ...row.source,
                parameters: { strokeColor: "#112233", strokeThickness: "thick" },
              },
            };
          }
          if (row.id === "solarAnalemma" && row.source.kind === "derived") {
            return {
              ...row,
              source: {
                ...row.source,
                parameters: { utcHour: 12, strokeColor: "#fedcba", strokeThickness: "thin" },
              },
            };
          }
          return row;
        }),
      },
    };
    const moonLayer = createOverlayLayer(
      config.scene.layers.find((l) => l.id === "sublunarMarker")!,
      { zIndex: 5, opacity: 1 },
      config,
    );
    const locusLayer = createOverlayLayer(
      config.scene.layers.find((l) => l.id === "lunarLocus")!,
      { zIndex: 4, opacity: 1 },
      config,
    );
    const analemmaLayer = createOverlayLayer(
      config.scene.layers.find((l) => l.id === "solarAnalemma")!,
      { zIndex: 3, opacity: 1 },
      config,
    );
    const time = createTimeContext(Date.UTC(2026, 0, 16, 22, 0, 0, 0), 0, true);
    const moon = moonLayer!.getState(time).data;
    const locus = locusLayer!.getState(time).data;
    const analemma = analemmaLayer!.getState(time).data;
    expect(isSublunarMarkerPayload(moon)).toBe(true);
    expect(isLunarLocusPayload(locus)).toBe(true);
    expect(isEquirectangularPolylinePayload(analemma)).toBe(true);
    if (isSublunarMarkerPayload(moon)) {
      expect(moon.appearance.size).toBe("large");
      expect(moon.appearance.librationStyle).toBe("crosshair");
      expect(moon.appearance.librationColor).toBe("#abcdef");
    }
    if (isLunarLocusPayload(locus)) {
      expect(locus.strokeColor).toBe("#112233");
      expect(locus.strokeThickness).toBe("thick");
      expect(locus.moonSize).toBe("large");
    }
    if (isEquirectangularPolylinePayload(analemma)) {
      expect(analemma.strokeColor).toBe("#fedcba");
      expect(analemma.strokeThickness).toBe("thin");
    }
  });

  it("resolves Moon observer orientation from chrome reference city, not Moon parameters", () => {
    const utcMs = Date.UTC(2021, 11, 10);
    const knoxConfig = {
      ...DEFAULT_APP_CONFIG,
      displayTime: {
        ...DEFAULT_APP_CONFIG.displayTime,
        topBandAnchor: { mode: "fixedCity" as const, cityId: "city.knoxville" },
      },
    };
    const sydneyConfig = {
      ...DEFAULT_APP_CONFIG,
      displayTime: {
        ...DEFAULT_APP_CONFIG.displayTime,
        topBandAnchor: { mode: "fixedCity" as const, cityId: "city.sydney" },
      },
    };
    const autoConfig = {
      ...DEFAULT_APP_CONFIG,
      displayTime: {
        ...DEFAULT_APP_CONFIG.displayTime,
        topBandAnchor: { mode: "auto" as const },
      },
    };
    const row = DEFAULT_APP_CONFIG.scene.layers.find((l) => l.id === "sublunarMarker")!;
    const knoxLayer = createOverlayLayer(row, { zIndex: 5, opacity: 1 }, knoxConfig);
    const sydneyLayer = createOverlayLayer(row, { zIndex: 5, opacity: 1 }, sydneyConfig);
    const autoLayer = createOverlayLayer(row, { zIndex: 5, opacity: 1 }, autoConfig);
    const time = createTimeContext(utcMs, 0, true);
    const knox = knoxLayer!.getState(time).data;
    const sydney = sydneyLayer!.getState(time).data;
    const auto = autoLayer!.getState(time).data;
    expect(isSublunarMarkerPayload(knox)).toBe(true);
    expect(isSublunarMarkerPayload(sydney)).toBe(true);
    expect(isSublunarMarkerPayload(auto)).toBe(true);
    if (isSublunarMarkerPayload(knox) && isSublunarMarkerPayload(sydney) && isSublunarMarkerPayload(auto)) {
      expect(knox.librationOrientationDeg).not.toBeCloseTo(sydney.librationOrientationDeg, 0);
      expect(auto.librationOrientationDeg).toBe(0);
      expect(JSON.stringify(knox.appearance)).not.toMatch(/-83\.92/);
      expect(JSON.stringify(row.source)).not.toMatch(/city\.knoxville/);
      const expected = opticalLunarLibration(utcMs);
      expect(knox.librationLongitudeDeg).toBe(expected.longitudeDeg);
      expect(sydney.librationLongitudeDeg).toBe(expected.longitudeDeg);
    }
  });
});

const PLAN_TEST_LAYER_FLAGS = {
  baseMap: true,
  solarShading: true,
  grid: false,
  staticEquirectOverlay: false,
  globalCloudsIr: false,
  earthquakes: false,
  orbitalTracks: false,
  planetaryObjects: false,
  milkyWay: false,
  cityPins: false,
  subsolarMarker: false,
  sublunarMarker: false,
  lunarGroundTrack: false,
  lunarLocus: false,
  solarEclipse: false,
  lunarEclipse: false,
  solarAnalemma: false,
  liveFlight: false,
} as const;

function issOrbitalParams(scene: { layers: readonly { id: string; source: { kind: string; parameters?: Record<string, unknown> } }[] }) {
  const row = scene.layers.find((l) => l.id === "orbitalTracks");
  return row?.source.kind === "dynamicTracks" ? row.source.parameters : undefined;
}

function earthquakeParams(scene: { layers: readonly { id: string; source: { kind: string; parameters?: Record<string, unknown> } }[] }) {
  const row = scene.layers.find((l) => l.id === "earthquakes");
  return row?.source.kind === "dynamicPointFeatures" ? row.source.parameters : undefined;
}

function samePlan(a: SceneConfig, b: SceneConfig): boolean {
  const planFor = (scene: SceneConfig) =>
    planSceneLayers({ ...DEFAULT_APP_CONFIG, scene });
  return sceneLayerPlansEqual(planFor(a), planFor(b));
}

describe("layer plan", () => {
  it("changes when only emissive night-lights mode changes", () => {
    const base = buildDefaultSceneConfig(PLAN_TEST_LAYER_FLAGS);
    const a: typeof base = {
      ...base,
      illumination: {
        ...base.illumination,
        emissiveNightLights: { ...base.illumination.emissiveNightLights, mode: "off" },
      },
    };
    const b: typeof base = {
      ...base,
      illumination: {
        ...base.illumination,
        emissiveNightLights: { ...base.illumination.emissiveNightLights, mode: "illustrative" },
      },
    };
    expect(samePlan(a, b)).toBe(false);
    expect(samePlan(a, a)).toBe(true);
  });

  it("changes when only emissive presentation intensity changes", () => {
    const a = buildDefaultSceneConfig(PLAN_TEST_LAYER_FLAGS);
    const b: typeof a = {
      ...a,
      illumination: {
        ...a.illumination,
        emissiveNightLights: {
          ...a.illumination.emissiveNightLights,
          presentation: {
            ...a.illumination.emissiveNightLights.presentation,
            intensity: 3,
          },
        },
      },
    };
    expect(samePlan(a, b)).toBe(false);
  });

  it("is unchanged when only the global overlay readability scale changes, which is applied per frame", () => {
    const base = buildDefaultSceneConfig(PLAN_TEST_LAYER_FLAGS);
    const b: typeof base = {
      ...base,
      overlayReadability: {
        presentation: {
          ...base.overlayReadability.presentation,
          readabilityVeilScale01: 0.75,
        },
      },
    };
    expect(samePlan(base, b)).toBe(true);
  });

  it("changes when only overlay readability grid pilot veil changes", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, grid: true });
    const b: typeof base = {
      ...base,
      overlayReadability: {
        ...base.overlayReadability,
        perLayer: {
          grid: { readabilityVeilScale01: 0.5, overlayLiftMultiplier01: 1 },
        },
      },
    };
    expect(samePlan(base, b)).toBe(false);
    expect(samePlan(b, b)).toBe(true);
  });

  it("changes when only overlay readability solarAnalemma pilot veil changes", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, grid: true, solarAnalemma: true });
    const b: typeof base = {
      ...base,
      overlayReadability: {
        ...base.overlayReadability,
        perLayer: {
          solarAnalemma: { readabilityVeilScale01: 0.5, overlayLiftMultiplier01: 1 },
        },
      },
    };
    expect(samePlan(base, b)).toBe(false);
    expect(samePlan(b, b)).toBe(true);
  });

  it("changes when only overlay readability subsolarMarker pilot veil changes", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, subsolarMarker: true });
    const b: typeof base = {
      ...base,
      overlayReadability: {
        ...base.overlayReadability,
        perLayer: {
          subsolarMarker: { readabilityVeilScale01: 0.55, overlayLiftMultiplier01: 1 },
        },
      },
    };
    expect(samePlan(base, b)).toBe(false);
    expect(samePlan(b, b)).toBe(true);
  });

  it("changes when only overlay readability staticEquirectOverlay pilot lift changes", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, staticEquirectOverlay: true });
    const b: typeof base = {
      ...base,
      overlayReadability: {
        ...base.overlayReadability,
        perLayer: {
          staticEquirectOverlay: { readabilityVeilScale01: 1, overlayLiftMultiplier01: 0.9 },
        },
      },
    };
    expect(samePlan(base, b)).toBe(false);
    expect(samePlan(b, b)).toBe(true);
  });

  it("changes when only active eclipse shading intensity changes", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, solarEclipse: true });
    const a = applySolarEclipsePresentationToScene(base, { activeEclipseShadingIntensity: "normal" });
    const b = applySolarEclipsePresentationToScene(base, { activeEclipseShadingIntensity: "dramatic" });
    const off = applySolarEclipsePresentationToScene(base, { activeEclipseShadingEnabled: false });
    expect(samePlan(a, b)).toBe(false);
    expect(samePlan(a, off)).toBe(false);
    expect(samePlan(a, a)).toBe(true);
  });

  it("changes when only remaining lunar eclipse controls change", () => {
    const base = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, lunarEclipse: true });
    const shadowOff = applyLunarEclipsePresentationToScene(base, { showMoonEclipseShadow: false });
    const typesOff = applyLunarEclipsePresentationToScene(base, { showTypeTotal: false });
    const colorOnly = applyLunarEclipsePresentationToScene(base, { visibilityFootprintColor: "#ff00ff" });
    expect(samePlan(base, shadowOff)).toBe(false);
    expect(samePlan(base, typesOff)).toBe(false);
    expect(samePlan(base, colorOnly)).toBe(false);
    expect(samePlan(colorOnly, colorOnly)).toBe(true);
  });

  it("is unchanged when only Data event-playback preferences change", () => {
    const base = normalizeLibrationConfig(appConfigToV2(factoryAppConfig()));
    const patched = {
      ...base,
      data: {
        ...base.data,
        eventPlayback: applyEventPlayback(base.data.eventPlayback, { loop: false }),
      },
    };
    expect(samePlan(base.scene!, patched.scene!)).toBe(true);
  });

  it("changes when only ISS orbital presentation parameters change", () => {
    const a = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, orbitalTracks: true });
    const b = applyIssOrbitalPresentationToScene(a, { pastColor: "#ff0000" });
    expect(samePlan(a, a)).toBe(true);
    expect(samePlan(a, b)).toBe(false);
    expect(issOrbitalParams(a)?.pastColor).toBe(DEFAULT_ISS_ORBITAL_PRESENTATION.pastColor);
    expect(issOrbitalParams(b)?.pastColor).toBe("#ff0000");
  });

  it("changes when only earthquake presentation parameters change", () => {
    const a = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, earthquakes: true });
    const b = applyEarthquakePresentationToScene(a, { minMagnitude: "5" });
    expect(samePlan(a, a)).toBe(true);
    expect(samePlan(a, b)).toBe(false);
    expect(earthquakeParams(a)?.minMagnitude).toBe(DEFAULT_EARTHQUAKE_PRESENTATION.minMagnitude);
    expect(earthquakeParams(a)?.showLabelOnHover).toBe(true);
    expect(earthquakeParams(b)?.minMagnitude).toBe("5");
  });

  it("changes when only planetary presentation parameters change", () => {
    const a = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, planetaryObjects: true });
    const b = applyPlanetaryObjectsPresentationToScene(a, {
      bodies: { mars: { enabled: true, color: "#ff00ff" } },
    });
    expect(samePlan(a, a)).toBe(true);
    expect(samePlan(a, b)).toBe(false);
  });

  it("changes when only Milky Way presentation parameters change", () => {
    const a = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, milkyWay: true });
    const b = applyMilkyWayPresentationToScene(a, { visibilityContoursEnabled: true });
    expect(samePlan(a, a)).toBe(true);
    expect(samePlan(a, b)).toBe(false);
    const c = applyMilkyWayPresentationToScene(b, { showVisibilityContourLabels: false });
    expect(samePlan(b, c)).toBe(false);
  });

  it("is unchanged when only a disabled layer's readability changes", () => {
    const base = buildDefaultSceneConfig(PLAN_TEST_LAYER_FLAGS);
    const b: typeof base = {
      ...base,
      overlayReadability: {
        ...base.overlayReadability,
        perLayer: { grid: { readabilityVeilScale01: 0.5, overlayLiftMultiplier01: 1 } },
      },
    };
    expect(samePlan(base, b)).toBe(true);
  });

  it("lists the layers a configuration composites, base map first", () => {
    const scene = buildDefaultSceneConfig({ ...PLAN_TEST_LAYER_FLAGS, grid: true });
    const plan = planSceneLayers({ ...DEFAULT_APP_CONFIG, scene });
    expect(plan.map((spec) => spec.kind)).toEqual(["baseMap", "solarShading", "latLonGrid"]);
  });

  it("lays the clouds of the night over its shading, and those of the day under it", () => {
    const config = normalizeLibrationConfig(appConfigToV2(factoryAppConfig()));
    const scene = applyLayerEnablementToScene(config.scene, { trueColorClouds: true, solarShading: true });
    const specs = planSceneLayers({ ...factoryAppConfig(), scene });
    const clouds = specs.flatMap((spec) =>
      spec.kind === "dynamicEquirectRaster" && spec.input.sceneLayerId === "trueColorClouds" ? [spec] : [],
    );
    const shading = specs.find(({ kind }) => kind === "solarShading")!;
    expect(clouds.map(({ input }) => input.part)).toEqual([undefined, "night"]);
    const zOf = (spec: (typeof specs)[number]) => createLayerFromSpec(spec)!.zIndex;
    expect(zOf(clouds[0]!)).toBeLessThan(zOf(shading));
    expect(zOf(clouds[1]!)).toBeGreaterThan(zOf(shading));
    expect(new Set(clouds.map((spec) => createLayerFromSpec(spec)!.id)).size).toBe(2);
  });

  it("is plain data, so comparing it cannot miss an input", () => {
    const everythingOn = Object.fromEntries(
      Object.keys(PLAN_TEST_LAYER_FLAGS).map((key) => [key, true]),
    ) as Record<SceneContentId, boolean>;
    const scene = buildDefaultSceneConfig(everythingOn);
    const plan = planSceneLayers({ ...DEFAULT_APP_CONFIG, scene });
    expect(plan).toHaveLength(Object.keys(everythingOn).length);
    expect(structuredClone(plan)).toEqual(plan);
  });
});

describe("layer construction boundary", () => {
  it("keeps configuration documents out of every layer module except the plan", () => {
    const layersDir = "src/layers";
    const offenders = readdirSync(layersDir)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|testSupport/.test(f) && f !== "sceneLayerPlan.ts")
      .filter((f) =>
        /\bAppConfig\b|LibrationConfigV2|factoryAppConfig|\bSceneConfig\b|\w+FromScene\b/.test(
          readFileSync(`${layersDir}/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""),
        ),
      );
    expect(offenders).toEqual([]);
  });
});

describe("names of pins given to the city labels", () => {
  const pinNames = (config: Partial<typeof DEFAULT_APP_CONFIG>, cityPins = true) => {
    const spec = planSceneLayers({
      ...DEFAULT_APP_CONFIG,
      ...config,
      scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { cityLabels: true, cityPins }),
    }).find(({ kind }) => kind === "cityLabels");
    return spec?.kind === "cityLabels" ? spec.input.pinNames?.pins.map(({ name }) => name) : undefined;
  };

  it("are those on the map", () => {
    const customPins = [
      { id: "a", label: "Home", latitude: 1, longitude: 2, enabled: true },
      { id: "b", label: "Hidden", latitude: 1, longitude: 2, enabled: false },
    ];
    expect(pinNames({ customPins, visibleCityIds: ["city.london"] })).toEqual(["London", "Home"]);
    expect(pinNames({ customPins, visibleCityIds: ["city.london"] }, false)).toEqual([]);
  });
});

describe("names of cities on flight routes", () => {
  it("are left to the city labels while those are on", () => {
    const showNames = (cityLabels: boolean) => {
      const spec = planSceneLayers({
        ...DEFAULT_APP_CONFIG,
        scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, { flightRoutes: true, cityLabels }),
      }).find(({ kind }) => kind === "flightRoutes");
      return spec?.kind === "flightRoutes" && spec.input.presentation?.showNames;
    };
    expect(showNames(false)).toBe(true);
    expect(showNames(true)).toBe(false);
  });
});

describe("credits on the map", () => {
  const rowsWith = (enabled: Parameters<typeof applyLayerEnablementToScene>[1]) =>
    Object.fromEntries(
      planSceneLayers({
        ...DEFAULT_APP_CONFIG,
        scene: applyLayerEnablementToScene(DEFAULT_APP_CONFIG.scene, {
          liveFlight: false,
          ...enabled,
        }),
      }).flatMap(({ kind, input }) =>
        "creditRow" in input ? [[kind, input.creditRow]] : [],
      ),
    );

  it("stand one under the other, without gaps for layers that are off", () => {
    expect(rowsWith({ tectonicPlates: true })).toEqual({ tectonicPlates: 0 });
    expect(rowsWith({ tectonicPlates: true, civilDates: true, timeZones: true })).toEqual({
      tectonicPlates: 1,
    });
    expect(rowsWith({ oceanCurrents: true })).toEqual({ oceanCurrents: 0 });
    expect(rowsWith({ oceanCurrents: true, tectonicPlates: true, civilDates: true })).toEqual({
      tectonicPlates: 1,
      oceanCurrents: 2,
    });
    expect(rowsWith({ oceanCurrents: true, flightRoutes: true })).toEqual({
      oceanCurrents: 0,
      flightRoutes: 1,
    });
  });
});
