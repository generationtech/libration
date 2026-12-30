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

import { afterEach, describe, expect, it } from "vitest";
import { getActiveAppConfig } from "../displayPresets";
import { DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG, DEFAULT_PIN_PRESENTATION } from "../appConfig";
import {
  appConfigToV2,
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
} from "./librationConfig";
import {
  applyLunarEclipsePresentationToScene,
  applyLayerEnablementToScene,
  isSceneLayerEnabled,
} from "./sceneConfig";
import persistenceSource from "./workingV2Persistence.ts?raw";
import {
  loadPersistedWorkingV2,
  persistWorkingV2,
  reviveLibrationConfigV2FromUnknown,
  resolveStartupWorkingV2,
  setWorkingV2PersistenceSuppressed,
  WORKING_V2_LOCAL_STORAGE_KEY,
} from "./workingV2Persistence";

const configUiSources = import.meta.glob<string>("../../components/config/**/*.{ts,tsx}", {
  eager: true,
  query: "?raw",
  import: "default",
});

function makeMemoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => {
      m.clear();
    },
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => {
      m.delete(k);
    },
    setItem: (k, v) => {
      m.set(k, v);
    },
  } as Storage;
}

function assertSourceImportsNoRenderer(source: string, label: string): void {
  const fromStatic = /\bfrom\s+["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = fromStatic.exec(source)) !== null) {
    const p = m[1];
    if (p.includes("renderer")) {
      throw new Error(`${label} must not import renderer: ${p}`);
    }
  }
  const importDyn = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  while ((m = importDyn.exec(source)) !== null) {
    const p = m[1];
    if (p.includes("renderer")) {
      throw new Error(`${label} must not import renderer (dynamic): ${p}`);
    }
  }
}

const ALLOWED_PERSISTED_TOP_KEYS = ["chrome", "data", "geography", "meta", "pins", "scene"];

/** The flat on/off record that documents saved before ADR 0039 carried. */
const LEGACY_LAYER_FLAGS = {
  baseMap: true,
  solarShading: true,
  grid: false,
  staticEquirectOverlay: false,
  globalCloudsIr: true,
  earthquakes: false,
  orbitalTracks: false,
  planetaryObjects: false,
  milkyWay: false,
  cityPins: true,
  subsolarMarker: true,
  sublunarMarker: true,
  lunarGroundTrack: false,
  lunarLocus: false,
  solarEclipse: true,
  lunarEclipse: true,
  solarAnalemma: false,
};

describe("workingV2Persistence", () => {
  afterEach(() => {
    setWorkingV2PersistenceSuppressed(false);
  });
  describe("startup / load", () => {
    it("loads a valid stored v2 document on startup", () => {
      const stored = normalizeLibrationConfig(defaultLibrationConfigV2());
      stored.scene = applyLayerEnablementToScene(stored.scene, { grid: !isSceneLayerEnabled(stored.scene, "grid") });
      const mem = makeMemoryStorage();
      mem.setItem(WORKING_V2_LOCAL_STORAGE_KEY, JSON.stringify(stored));

      const got = resolveStartupWorkingV2(mem, () => appConfigToV2(getActiveAppConfig()));
      expect(isSceneLayerEnabled(got.scene, "grid")).toBe(isSceneLayerEnabled(stored.scene, "grid"));
    });

    it("falls back safely when storage is absent", () => {
      const got = resolveStartupWorkingV2(null, () => appConfigToV2(getActiveAppConfig()));
      expect(got).toEqual(
        normalizeLibrationConfig(appConfigToV2(getActiveAppConfig())),
      );
    });

    it("falls back safely when stored JSON is malformed", () => {
      const mem = makeMemoryStorage();
      mem.setItem(WORKING_V2_LOCAL_STORAGE_KEY, "{ not json");
      const got = resolveStartupWorkingV2(mem, () => appConfigToV2(getActiveAppConfig()));
      expect(got).toEqual(
        normalizeLibrationConfig(appConfigToV2(getActiveAppConfig())),
      );
    });

    it("falls back safely when stored shape is invalid", () => {
      expect(reviveLibrationConfigV2FromUnknown({ foo: 1 })).toBeNull();
      expect(reviveLibrationConfigV2FromUnknown(null)).toBeNull();
      const mem = makeMemoryStorage();
      mem.setItem(WORKING_V2_LOCAL_STORAGE_KEY, JSON.stringify({ meta: { schemaVersion: 2 } }));
      expect(loadPersistedWorkingV2(mem)).toBeNull();
    });

    describe("documents saved with a flat `layers` record", () => {
      const current = () => normalizeLibrationConfig(defaultLibrationConfigV2());

      it("applies the flags to the scene, which they used to override, and drops them", () => {
        const base = current();
        const revived = reviveLibrationConfigV2FromUnknown({ ...base, layers: LEGACY_LAYER_FLAGS });
        expect(revived).not.toHaveProperty("layers");
        expect(revived).toEqual({
          ...base,
          scene: applyLayerEnablementToScene(base.scene, { grid: false, globalCloudsIr: true }),
        });
      });

      it("keeps the scene's own state for layers the record does not mention", () => {
        const base = current();
        const scene = applyLayerEnablementToScene(base.scene, { milkyWay: true, grid: true });
        const revived = reviveLibrationConfigV2FromUnknown({ ...base, scene, layers: { grid: false } });
        expect(isSceneLayerEnabled(revived!.scene, "milkyWay")).toBe(true);
        expect(isSceneLayerEnabled(revived!.scene, "grid")).toBe(false);
      });

      it("builds the scene from the flags when the document has no scene", () => {
        const { scene: _scene, ...rest } = current();
        const revived = reviveLibrationConfigV2FromUnknown({ ...rest, layers: LEGACY_LAYER_FLAGS });
        expect(isSceneLayerEnabled(revived!.scene, "grid")).toBe(false);
        expect(isSceneLayerEnabled(revived!.scene, "globalCloudsIr")).toBe(true);
      });

      it("rejects a malformed record, and a document with neither record nor scene", () => {
        const { scene: _scene, ...rest } = current();
        expect(reviveLibrationConfigV2FromUnknown({ ...current(), layers: { grid: "yes" } })).toBeNull();
        expect(reviveLibrationConfigV2FromUnknown({ ...current(), layers: [] })).toBeNull();
        expect(reviveLibrationConfigV2FromUnknown(rest)).toBeNull();
      });
    });

    it("rejects wrong schema version", () => {
      const base = normalizeLibrationConfig(defaultLibrationConfigV2());
      const bad = { ...base, meta: { ...base.meta, schemaVersion: 3 } };
      expect(reviveLibrationConfigV2FromUnknown(bad)).toBeNull();
    });

    it("revives JSON missing chrome.layout by normalizing layout to defaults", () => {
      const base = normalizeLibrationConfig(defaultLibrationConfigV2());
      const legacy = {
        meta: base.meta,
        layers: LEGACY_LAYER_FLAGS,
        pins: base.pins,
        chrome: { displayTime: base.chrome.displayTime },
        geography: base.geography,
        data: base.data,
      };
      const revived = reviveLibrationConfigV2FromUnknown(legacy);
      expect(revived).not.toBeNull();
      expect(revived!.chrome.layout).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    });

    it("revives pre–Phase 6c JSON that has pins.appearance and pins.controls but no presentation", () => {
      const base = normalizeLibrationConfig(defaultLibrationConfigV2());
      const legacy = {
        meta: base.meta,
        layers: LEGACY_LAYER_FLAGS,
        pins: {
          reference: base.pins.reference,
          custom: base.pins.custom,
          appearance: {},
          controls: {},
        },
        chrome: base.chrome,
        geography: base.geography,
        data: base.data,
      };
      const revived = reviveLibrationConfigV2FromUnknown(legacy);
      expect(revived).not.toBeNull();
      expect(revived!.pins.presentation).toEqual(DEFAULT_PIN_PRESENTATION);
    });
  });

  describe("persisted payload shape", () => {
    it("persisted JSON contains only durable v2 top-level domains (no UI session keys)", () => {
      const mem = makeMemoryStorage();
      const doc = normalizeLibrationConfig(defaultLibrationConfigV2());
      mem.setItem(WORKING_V2_LOCAL_STORAGE_KEY, JSON.stringify(doc));
      const raw = mem.getItem(WORKING_V2_LOCAL_STORAGE_KEY);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!) as Record<string, unknown>;
      const keys = Object.keys(parsed).sort();
      expect(keys).toEqual([...ALLOWED_PERSISTED_TOP_KEYS]);
      expect(parsed).not.toHaveProperty("isConfigOpen");
      expect(parsed).not.toHaveProperty("activeTab");
    });

    it("persistWorkingV2 writes when suppression is off and is a no-op when on", () => {
      const mem = makeMemoryStorage();
      const doc = normalizeLibrationConfig(defaultLibrationConfigV2());
      persistWorkingV2(mem, doc);
      expect(mem.getItem(WORKING_V2_LOCAL_STORAGE_KEY)).not.toBeNull();

      mem.clear();
      setWorkingV2PersistenceSuppressed(true);
      persistWorkingV2(mem, doc);
      expect(mem.getItem(WORKING_V2_LOCAL_STORAGE_KEY)).toBeNull();

      setWorkingV2PersistenceSuppressed(false);
      persistWorkingV2(mem, doc);
      expect(mem.getItem(WORKING_V2_LOCAL_STORAGE_KEY)).not.toBeNull();
    });

    it("accepts legacy lunar Moon-visible keys on load and omits them on save", () => {
      const base = normalizeLibrationConfig(defaultLibrationConfigV2());
      const legacy = {
        ...base,
        scene: {
          ...base.scene!,
          layers: base.scene!.layers.map((l) => {
            if (l.id !== "lunarEclipse" || l.source.kind !== "derived") {
              return l;
            }
            return {
              ...l,
              source: {
                ...l.source,
                parameters: {
                  ...(l.source.parameters ?? {}),
                  showVisibilityRegion: false,
                  showForecastVisibilityRegion: true,
                  showVisibilityBoundary: true,
                  showForecastVisibilityBoundary: true,
                  visibilityRegionColor: "#abcdef",
                },
              },
            };
          }),
        },
      };
      const mem = makeMemoryStorage();
      mem.setItem(WORKING_V2_LOCAL_STORAGE_KEY, JSON.stringify(legacy));
      const loaded = resolveStartupWorkingV2(mem, () => appConfigToV2(getActiveAppConfig()));
      const row = loaded.scene?.layers.find((l) => l.id === "lunarEclipse");
      const params = row?.source.kind === "derived" ? row.source.parameters : undefined;
      expect(params).not.toHaveProperty("showVisibilityRegion");
      expect(params).not.toHaveProperty("showVisibilityBoundary");
      expect(params).not.toHaveProperty("showForecastVisibilityRegion");
      expect(params).not.toHaveProperty("showForecastVisibilityBoundary");
      expect(params).not.toHaveProperty("visibilityRegionColor");
      expect(params?.showMoonEclipseShadow).toBe(true);
      persistWorkingV2(mem, loaded);
      const saved = JSON.parse(mem.getItem(WORKING_V2_LOCAL_STORAGE_KEY)!) as typeof loaded;
      const savedRow = saved.scene?.layers.find((l) => l.id === "lunarEclipse");
      const savedParams = savedRow?.source.kind === "derived" ? savedRow.source.parameters : undefined;
      expect(savedParams).not.toHaveProperty("showVisibilityRegion");
      expect(savedParams).not.toHaveProperty("showVisibilityBoundary");
      expect(savedParams).not.toHaveProperty("showForecastVisibilityRegion");
      expect(savedParams).not.toHaveProperty("showForecastVisibilityBoundary");
      expect(savedParams).not.toHaveProperty("visibilityRegionColor");
    });

    it("round-trips an explicit lunar visibility footprint color and restores factory on a fresh document", () => {
      const base = normalizeLibrationConfig(defaultLibrationConfigV2());
      const painted = {
        ...base,
        scene: applyLunarEclipsePresentationToScene(base.scene!, { visibilityFootprintColor: "#ff00ff" }),
      };
      const mem = makeMemoryStorage();
      persistWorkingV2(mem, painted);
      const loaded = resolveStartupWorkingV2(mem, () => appConfigToV2(getActiveAppConfig()));
      const row = loaded.scene?.layers.find((l) => l.id === "lunarEclipse");
      const params = row?.source.kind === "derived" ? row.source.parameters : undefined;
      expect(params?.visibilityFootprintColor).toBe("#ff00ff");
      expect(params?.visibilityFootprintThickness).toBe("normal");
      const factory = resolveStartupWorkingV2(null, () => appConfigToV2(getActiveAppConfig()));
      const factoryRow = factory.scene?.layers.find((l) => l.id === "lunarEclipse");
      const factoryParams =
        factoryRow?.source.kind === "derived" ? factoryRow.source.parameters : undefined;
      expect(factoryParams?.visibilityFootprintColor).toBe("#6a9aa8");
    });
  });

  describe("import boundaries", () => {
    it("persistence and config UI modules do not import the renderer", () => {
      assertSourceImportsNoRenderer(persistenceSource, "workingV2Persistence.ts");
      for (const [path, source] of Object.entries(configUiSources)) {
        assertSourceImportsNoRenderer(source, path);
      }
    });
  });
});
