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
import librationConfigSource from "./librationConfig.ts?raw";
import { createLayerRegistryFromConfig } from "../../app/bootstrap";
import {
  DEFAULT_APP_CONFIG,
  DEFAULT_DATA_CONFIG,
  DEFAULT_DEMO_TIME_CONFIG,
  DEMO_TIME_SPEED_MAX,
  DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
  DEFAULT_GEOGRAPHY_CONFIG,
  DEFAULT_PIN_PRESENTATION,
  effectiveTopBandHourMarkerSelection,
  resolveCitiesForPins,
  type AppConfig,
} from "../appConfig";
import { PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID } from "../productFontConstants";
import { BUILT_IN_PRESETS } from "../builtInPresets";
import { normalizeHourMarkersInput } from "../topBandHourMarkersPersistenceAdapter";
import {
  appConfigToV2,
  assertIsNormalizedLibrationConfig,
  cloneV2,
  defaultLibrationConfigV2,
  normalizeCustomPinsArray,
  normalizeDisplayChromeLayout,
  normalizeData,
  normalizeGeography,
  normalizeLibrationConfig,
  normalizePinPresentation,
  v2ToAppConfig,
  type LibrationConfigV2,
} from "./librationConfig";

function sortLayerIds(registry: ReturnType<typeof createLayerRegistryFromConfig>): string[] {
  return [...registry.getLayers().map((l) => l.id)].sort();
}

function expectRoundTripAppConfig(cfg: AppConfig): void {
  const roundTripped = v2ToAppConfig(appConfigToV2(cfg));
  expect(appConfigToV2(roundTripped)).toEqual(appConfigToV2(cfg));
  expect(roundTripped.scene.baseMap.presentationByMapId?.[roundTripped.scene.baseMap.id]).toEqual(
    roundTripped.scene.baseMap.presentation,
  );
}

const presetConfigs: readonly AppConfig[] = BUILT_IN_PRESETS.map(({ apply }) => {
  const draft = defaultLibrationConfigV2();
  apply(draft);
  return v2ToAppConfig(draft);
});

const threeCities: AppConfig = {
  ...DEFAULT_APP_CONFIG,
  visibleCityIds: ["city.london", "city.tokyo", "city.sydney"],
};

describe("librationConfig v2 (Phase 1)", () => {
  it("cloneV2 returns a normalized deep clone", () => {
    const base = normalizeLibrationConfig(defaultLibrationConfigV2());
    const c = cloneV2(base);
    expect(c).toEqual(base);
    expect(c).not.toBe(base);
    expect(c.pins.reference.visibleCityIds).not.toBe(base.pins.reference.visibleCityIds);
  });

  it("default alignment: defaultLibrationConfigV2 equals appConfigToV2(DEFAULT_APP_CONFIG)", () => {
    expect(defaultLibrationConfigV2()).toEqual(appConfigToV2(DEFAULT_APP_CONFIG));
  });

  it("default normalization sets pins.custom to an empty array", () => {
    expect(defaultLibrationConfigV2().pins.custom).toEqual([]);
    expect(appConfigToV2(DEFAULT_APP_CONFIG).pins.custom).toEqual([]);
  });

  it("normalizeDisplayChromeLayout coerces invalid values to defaults", () => {
    expect(normalizeDisplayChromeLayout(undefined)).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    expect(normalizeDisplayChromeLayout(null)).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    expect(
      normalizeDisplayChromeLayout({
        bottomInformationBarVisible: "no",
        timezoneLetterRowVisible: 1,
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    expect(
      normalizeDisplayChromeLayout({
        bottomInformationBarVisible: false,
        timezoneLetterRowVisible: true,
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      bottomInformationBarVisible: false,
      timezoneLetterRowVisible: true,
    });
    expect(
      normalizeDisplayChromeLayout({
        bottomInformationBarVisible: true,
        timezoneLetterRowVisible: "yes",
        topChromePalette: "neon",
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    expect(
      normalizeDisplayChromeLayout({
        bottomInformationBarVisible: true,
        timezoneLetterRowVisible: true,
        tickTapeVisible: false,
        topChromePalette: "paper",
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      tickTapeVisible: false,
      timezoneLetterRowVisible: true,
    });
  });

  it("gives setups saved before the slim top band the slim one, and keeps a chosen style", () => {
    const config = defaultLibrationConfigV2();
    const older = JSON.parse(JSON.stringify(config));
    delete older.chrome.layout.topBandStyle;
    expect(normalizeLibrationConfig(older).chrome.layout).toMatchObject({
      topBandStyle: "slim",
    });

    config.chrome.layout.topBandStyle = "full";
    expect(normalizeLibrationConfig(JSON.parse(JSON.stringify(config))).chrome.layout).toMatchObject({
      topBandStyle: "full",
    });
  });

  it("keeps the sky panel off unless it was turned on, and keeps it on when saved", () => {
    expect(normalizeDisplayChromeLayout({ skyPanelVisible: "yes" }).skyPanelVisible).toBe(false);
    const config = defaultLibrationConfigV2();
    expect(config.chrome.layout.skyPanelVisible).toBe(false);
    config.chrome.layout.skyPanelVisible = true;
    const saved: unknown = JSON.parse(JSON.stringify(config));
    expect(normalizeLibrationConfig(saved as typeof config).chrome.layout.skyPanelVisible).toBe(true);
  });

  it("announces events unless that was turned off", () => {
    expect(normalizeDisplayChromeLayout({}).eventNoticesVisible).toBe(true);
    const config = defaultLibrationConfigV2();
    config.chrome.layout.eventNoticesVisible = false;
    const saved: unknown = JSON.parse(JSON.stringify(config));
    expect(normalizeLibrationConfig(saved as typeof config).chrome.layout.eventNoticesVisible).toBe(false);
  });

  it("normalizeDisplayChromeLayout defaults bottomTimeShowSeconds to false and accepts true", () => {
    expect(normalizeDisplayChromeLayout({}).bottomTimeShowSeconds).toBe(false);
    expect(
      normalizeDisplayChromeLayout({ bottomTimeShowSeconds: true }).bottomTimeShowSeconds,
    ).toBe(true);
    expect(
      normalizeDisplayChromeLayout({ bottomTimeShowSeconds: false }).bottomTimeShowSeconds,
    ).toBe(false);
  });

  it("cloneV2 and v2ToAppConfig preserve bottomTimeShowSeconds", () => {
    const base = normalizeLibrationConfig(defaultLibrationConfigV2());
    const withOff = normalizeLibrationConfig({
      ...base,
      chrome: {
        ...base.chrome,
        layout: { ...base.chrome.layout, bottomTimeShowSeconds: false },
      },
    });
    expect(withOff.chrome.layout.bottomTimeShowSeconds).toBe(false);
    expect(cloneV2(withOff).chrome.layout.bottomTimeShowSeconds).toBe(false);
    expect(v2ToAppConfig(withOff).displayChromeLayout.bottomTimeShowSeconds).toBe(false);

    const withOn = normalizeLibrationConfig({
      ...base,
      chrome: {
        ...base.chrome,
        layout: { ...base.chrome.layout, bottomTimeShowSeconds: true },
      },
    });
    expect(withOn.chrome.layout.bottomTimeShowSeconds).toBe(true);
    expect(v2ToAppConfig(withOn).displayChromeLayout.bottomTimeShowSeconds).toBe(true);
  });

  it("factory pin presentation omits time; missing keys take new defaults; explicit old values survive", () => {
    expect(DEFAULT_PIN_PRESENTATION.labelMode).toBe("city");
    expect(DEFAULT_PIN_PRESENTATION.pinDateTimeDisplayMode).toBe("time");
    expect(normalizePinPresentation({}).labelMode).toBe("city");
    expect(normalizePinPresentation({}).pinDateTimeDisplayMode).toBe("time");
    expect(
      normalizePinPresentation({
        labelMode: "cityAndTime",
        pinDateTimeDisplayMode: "timeWithSeconds",
      }),
    ).toEqual({
      ...DEFAULT_PIN_PRESENTATION,
      labelMode: "cityAndTime",
      pinDateTimeDisplayMode: "timeWithSeconds",
    });
  });

  it("normalizeDisplayChromeLayout keeps valid defaultTextFontAssetId, migrates legacy key, and drops unknown font ids", () => {
    expect(
      normalizeDisplayChromeLayout({
        defaultTextFontAssetId: "computer",
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      defaultTextFontAssetId: "computer",
    });
    expect(
      normalizeDisplayChromeLayout({
        topBandTextChromeDefaultFontAssetId: "computer",
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      defaultTextFontAssetId: "computer",
    });
    expect(
      normalizeDisplayChromeLayout({
        defaultTextFontAssetId: "not-a-bundled-font",
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
  });

  it("normalizeDisplayChromeLayout drops explicit renderer-default sentinel on global default (canonical omission)", () => {
    expect(
      normalizeDisplayChromeLayout({
        defaultTextFontAssetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
  });

  it("normalizeDisplayChromeLayout keeps valid timezoneLetterRowFontAssetId and drops unknown font ids", () => {
    expect(
      normalizeDisplayChromeLayout({
        timezoneLetterRowFontAssetId: "computer",
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      timezoneLetterRowFontAssetId: "computer",
    });
    expect(
      normalizeDisplayChromeLayout({
        timezoneLetterRowFontAssetId: "not-a-bundled-font",
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
  });

  it("normalizeDisplayChromeLayout keeps valid bottomReadoutFontAssetId and configUiFontAssetId, drops unknown ids", () => {
    expect(
      normalizeDisplayChromeLayout({
        bottomReadoutFontAssetId: "computer",
        configUiFontAssetId: "flip-clock",
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      bottomReadoutFontAssetId: "computer",
      configUiFontAssetId: "flip-clock",
    });
    expect(
      normalizeDisplayChromeLayout({
        bottomReadoutFontAssetId: "bogus",
        configUiFontAssetId: "bogus",
      }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
  });

  it("normalizePinPresentation migrates legacy pinTextFontAssetId to both pin fonts when split fields absent", () => {
    expect(
      normalizePinPresentation({
        pinTextFontAssetId: "computer",
      }),
    ).toEqual({
      ...DEFAULT_PIN_PRESENTATION,
      pinCityNameFontAssetId: "computer",
      pinDateTimeFontAssetId: "computer",
    });
    expect(
      normalizePinPresentation({
        pinTextFontAssetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      }),
    ).toEqual({
      ...DEFAULT_PIN_PRESENTATION,
      pinCityNameFontAssetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      pinDateTimeFontAssetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
    });
    expect(
      normalizePinPresentation({
        pinTextFontAssetId: "not-a-font",
      }),
    ).toEqual(DEFAULT_PIN_PRESENTATION);
  });

  it("normalizePinPresentation keeps valid split pin fonts and does not emit legacy pinTextFontAssetId", () => {
    expect(
      normalizePinPresentation({
        pinCityNameFontAssetId: "computer",
        pinDateTimeFontAssetId: "dotmatrix-regular",
      }),
    ).toEqual({
      ...DEFAULT_PIN_PRESENTATION,
      pinCityNameFontAssetId: "computer",
      pinDateTimeFontAssetId: "dotmatrix-regular",
    });
  });

  it("normalizePinPresentation coerces pinDateTimeDisplayMode and defaults invalid values", () => {
    expect(
      normalizePinPresentation({
        pinDateTimeDisplayMode: "dateOnly",
      }),
    ).toEqual({
      ...DEFAULT_PIN_PRESENTATION,
      pinDateTimeDisplayMode: "dateOnly",
    });
    expect(
      normalizePinPresentation({
        pinDateTimeDisplayMode: "bogus",
      }),
    ).toEqual(DEFAULT_PIN_PRESENTATION);
  });

  it("normalizeDisplayChromeLayout ignores unknown obsolete flat hour-marker property names", () => {
    const baseline = normalizeDisplayChromeLayout({});
    expect(
      normalizeDisplayChromeLayout({
        // Historical names; not part of the schema — ensures stray keys do not affect output.
        hourMarkerNumericRepresentation: "segment",
        topBandHourMarkersCustomRepresentationEnabled: true,
      }),
    ).toEqual(baseline);
  });

  it("normalizeDisplayChromeLayout ignores legacy lower-left HUD row keys (Local/Refer/UTC/seconds)", () => {
    const baseline = normalizeDisplayChromeLayout({});
    expect(
      normalizeDisplayChromeLayout({
        bottomTimeStackShowLocal: false,
        bottomTimeStackShowRefer: false,
        bottomTimeStackShowUtc: true,
        bottomTimeStackShowSeconds: false,
      }),
    ).toEqual(baseline);
  });

  it("normalizeDisplayChromeLayout normalizes only structured hourMarkers", () => {
    expect(
      normalizeDisplayChromeLayout({
        hourMarkers: {
          realization: {
            kind: "text",
            fontAssetId: "zeroes-one",
            appearance: { color: "  #aabbcc  " },
          },
          layout: { sizeMultiplier: 5 },
        },
      }),
    ).toEqual({
      ...DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG,
      hourMarkers: {
        indicatorEntriesAreaVisible: true,
        realization: { kind: "text", fontAssetId: "zeroes-one", appearance: { color: "#aabbcc" } },
        layout: { sizeMultiplier: 2 },
      },
    });
    expect(
      normalizeDisplayChromeLayout({
        hourMarkers: {
          realization: { kind: "text", fontAssetId: "kremlin", appearance: {} },
          layout: { sizeMultiplier: 0.25 },
        },
      }).hourMarkers.layout.sizeMultiplier,
    ).toBe(0.5);
  });

  it("effectiveTopBandHourMarkerSelection reads structured hourMarkers only", () => {
    expect(effectiveTopBandHourMarkerSelection(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG)).toEqual({
      kind: "text",
      fontAssetId: PRODUCT_TEXT_RENDERER_DEFAULT_FONT_ASSET_ID,
      sizeMultiplier: 1.2,
    });
    expect(
      effectiveTopBandHourMarkerSelection(
        normalizeDisplayChromeLayout({
        hourMarkers: {
          realization: { kind: "text", fontAssetId: "dotmatrix-regular", appearance: {} },
          layout: { sizeMultiplier: 1 },
        },
        }),
      ),
    ).toEqual({
      kind: "text",
      fontAssetId: "dotmatrix-regular",
      sizeMultiplier: 1,
    });
    expect(
      effectiveTopBandHourMarkerSelection(
        normalizeDisplayChromeLayout({
        hourMarkers: {
          realization: { kind: "radialWedge", appearance: {} },
          layout: { sizeMultiplier: 1 },
        },
        }),
      ),
    ).toEqual({ kind: "glyph", glyphMode: "radialWedge", sizeMultiplier: 1 });
  });

  it("normalizeHourMarkersInput defaults for empty hourMarkers on layout input", () => {
    expect(normalizeHourMarkersInput(undefined)).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG.hourMarkers);
  });

  it("normalizeData coerces invalid values to defaults", () => {
    expect(normalizeData(undefined)).toEqual(DEFAULT_DATA_CONFIG);
    expect(normalizeData(null)).toEqual(DEFAULT_DATA_CONFIG);
    expect(
      normalizeData({
        mode: "live",
        showDataAnnotations: "yes",
      }),
    ).toEqual(DEFAULT_DATA_CONFIG);
    expect(
      normalizeData({
        mode: "demo",
        showDataAnnotations: true,
      }),
    ).toEqual({
      mode: "demo",
      showDataAnnotations: true,
      demoTime: { ...DEFAULT_DEMO_TIME_CONFIG },
      eventPlayback: DEFAULT_DATA_CONFIG.eventPlayback,
    });
  });

  it("normalizeData coerces demoTime fields safely", () => {
    expect(
      normalizeData({
        mode: "demo",
        showDataAnnotations: false,
        demoTime: {
          enabled: "yes" as unknown as boolean,
          startIsoUtc: "",
          speedMultiplier: -1,
        },
      }),
    ).toEqual({
      mode: "demo",
      showDataAnnotations: false,
      demoTime: {
        enabled: false,
        startIsoUtc: DEFAULT_DEMO_TIME_CONFIG.startIsoUtc,
        speedMultiplier: DEFAULT_DEMO_TIME_CONFIG.speedMultiplier,
      },
      eventPlayback: DEFAULT_DATA_CONFIG.eventPlayback,
    });
    const validStart = "2040-01-01T00:00:00.000Z";
    expect(
      normalizeData({
        mode: "demo",
        demoTime: { enabled: true, startIsoUtc: validStart, speedMultiplier: 120 },
      }).demoTime,
    ).toEqual({
      enabled: true,
      startIsoUtc: validStart,
      speedMultiplier: 120,
    });
  });

  it("normalizeData clamps speedMultiplier to DEMO_TIME_SPEED_MAX", () => {
    const start = "2040-01-01T00:00:00.000Z";
    expect(
      normalizeData({
        mode: "demo",
        demoTime: {
          enabled: true,
          startIsoUtc: start,
          speedMultiplier: DEMO_TIME_SPEED_MAX + 1_000_000,
        },
      }).demoTime,
    ).toEqual({
      enabled: true,
      startIsoUtc: start,
      speedMultiplier: DEMO_TIME_SPEED_MAX,
    });
    expect(
      normalizeData({
        mode: "demo",
        demoTime: {
          enabled: true,
          startIsoUtc: start,
          speedMultiplier: DEMO_TIME_SPEED_MAX,
        },
      }).demoTime.speedMultiplier,
    ).toBe(DEMO_TIME_SPEED_MAX);
  });

  it("normalizePinPresentation coerces invalid values to defaults", () => {
    expect(normalizePinPresentation(undefined)).toEqual(DEFAULT_PIN_PRESENTATION);
    expect(normalizePinPresentation(null)).toEqual(DEFAULT_PIN_PRESENTATION);
    expect(
      normalizePinPresentation({
        showLabels: "yes",
        labelMode: "bogus",
        scale: 99,
      }),
    ).toEqual(DEFAULT_PIN_PRESENTATION);
    expect(
      normalizePinPresentation({
        showLabels: false,
        labelMode: "city",
        scale: "large",
      }),
    ).toEqual({
      showLabels: false,
      labelMode: "city",
      scale: "large",
      pinDateTimeDisplayMode: DEFAULT_PIN_PRESENTATION.pinDateTimeDisplayMode,
    });
  });

  it("normalizeCustomPinsArray drops invalid entries and duplicate ids", () => {
    expect(
      normalizeCustomPinsArray([
        { id: "a", label: "A", latitude: 1, longitude: 2, enabled: true },
        null,
        { id: "", label: "x", latitude: 0, longitude: 0, enabled: true },
        { id: "b", label: "B", latitude: NaN, longitude: 0, enabled: true },
        { id: "a", label: "dup", latitude: 3, longitude: 4, enabled: false },
        { id: "c", label: "C", latitude: -10, longitude: 180, enabled: false },
      ]),
    ).toEqual([
      { id: "a", label: "A", latitude: 1, longitude: 2, enabled: true },
      { id: "c", label: "C", latitude: -10, longitude: 180, enabled: false },
    ]);
  });

  it("round-trip preserves custom pins on AppConfig", () => {
    const cfg: AppConfig = {
      ...DEFAULT_APP_CONFIG,
      customPins: [
        { id: "p1", label: "One", latitude: 10.5, longitude: -20, enabled: true },
        { id: "p2", label: "Two", latitude: 0, longitude: 0, enabled: false },
      ],
    };
    expectRoundTripAppConfig(cfg);
  });

  it("round-trip preserves pin presentation on AppConfig", () => {
    const cfg: AppConfig = {
      ...DEFAULT_APP_CONFIG,
      pinPresentation: {
        ...DEFAULT_PIN_PRESENTATION,
        showLabels: false,
        labelMode: "city",
        scale: "large",
      },
    };
    expectRoundTripAppConfig(cfg);
  });

  it("round-trip preserves hour marker color on AppConfig (structured hourMarkers)", () => {
    const displayChromeLayout = normalizeDisplayChromeLayout({
      hourMarkers: {
        realization: {
          kind: "text",
          fontAssetId: "zeroes-one",
          appearance: { color: "#aabbcc" },
        },
        layout: { sizeMultiplier: 1 },
      },
    });
    const cfg: AppConfig = {
      ...DEFAULT_APP_CONFIG,
      displayChromeLayout,
    };
    expectRoundTripAppConfig(cfg);
  });

  it("round-trip preserves data domain on AppConfig", () => {
    const cfg: AppConfig = {
      ...DEFAULT_APP_CONFIG,
      data: {
        ...DEFAULT_DATA_CONFIG,
        mode: "demo",
        showDataAnnotations: true,
        demoTime: {
          enabled: true,
          startIsoUtc: "2042-03-04T08:00:00.000Z",
          speedMultiplier: 120,
        },
      },
    };
    expectRoundTripAppConfig(cfg);
  });

  it("round-trip: DEFAULT_APP_CONFIG -> v2 -> AppConfig is deep-equal to original", () => {
    expectRoundTripAppConfig(DEFAULT_APP_CONFIG);
  });

  it("round-trip: every built-in preset", () => {
    for (const original of presetConfigs) {
      expectRoundTripAppConfig(original);
    }
  });

  it("normalized-shape invariants for appConfigToV2", () => {
    const samples: AppConfig[] = [
      DEFAULT_APP_CONFIG,
      ...presetConfigs,
      threeCities,
    ];
    for (const cfg of samples) {
      const v2 = appConfigToV2(cfg);
      assertIsNormalizedLibrationConfig(v2);
      expect(v2.meta.schemaVersion).toBe(2);
      expect(v2).not.toHaveProperty("layers");
      expect(v2.pins.reference.visibleCityIds).toEqual([...cfg.visibleCityIds]);
      expect(Array.isArray(v2.pins.custom)).toBe(true);
      expect(v2.pins.custom).toEqual(normalizeCustomPinsArray(cfg.customPins));
      expect(v2.pins.presentation).toEqual(cfg.pinPresentation);
      expect(v2.geography).toEqual(DEFAULT_GEOGRAPHY_CONFIG);
      expect(v2.chrome.layout).toEqual(cfg.displayChromeLayout);
      expect(v2.data).toEqual(normalizeData(cfg.data));
      expect(normalizeLibrationConfig(v2)).toEqual(v2);
    }
  });

  it("v2ToAppConfig maps enabled custom pins into derived AppConfig", () => {
    const base = defaultLibrationConfigV2();
    const v2 = normalizeLibrationConfig({
      ...base,
      pins: {
        ...base.pins,
        custom: [
          { id: "x", label: "X", latitude: 1, longitude: 2, enabled: true },
          { id: "y", label: "Y", latitude: 3, longitude: 4, enabled: false },
        ],
      },
    });
    const app = v2ToAppConfig(v2);
    expect(app.customPins).toEqual([
      { id: "x", label: "X", latitude: 1, longitude: 2, enabled: true },
      { id: "y", label: "Y", latitude: 3, longitude: 4, enabled: false },
    ]);
  });

  it("pin-resolution equivalence: every city and a few", () => {
    const cases: AppConfig[] = [
      DEFAULT_APP_CONFIG,
      threeCities,
    ];
    for (const original of cases) {
      const rt = v2ToAppConfig(appConfigToV2(original));
      expect(resolveCitiesForPins(rt)).toEqual(resolveCitiesForPins(original));
    }
  });

  it("layer registry equivalence after round-trip (all presets)", () => {
    for (const original of presetConfigs) {
      const rt = v2ToAppConfig(appConfigToV2(original));
      const a = createLayerRegistryFromConfig(original);
      const b = createLayerRegistryFromConfig(rt);
      expect(sortLayerIds(b)).toEqual(sortLayerIds(a));
    }
  });

  it("normalizeGeography coerces invalid values to defaults", () => {
    expect(normalizeGeography(undefined)).toEqual(DEFAULT_GEOGRAPHY_CONFIG);
    expect(normalizeGeography({ referenceMode: "bogus" })).toEqual(DEFAULT_GEOGRAPHY_CONFIG);
    expect(
      normalizeGeography({
        referenceMode: "fixedCoordinate",
        fixedCoordinate: {
          latitude: NaN,
          longitude: 500,
          label: 123 as unknown as string,
        },
      }),
    ).toEqual({
      referenceMode: "fixedCoordinate",
      fixedCoordinate: { latitude: 0, longitude: 180, label: "" },
      showFixedCoordinateLabelInTimezoneStrip: false,
    });
  });

  it("normalizeGeography coerces invalid showFixedCoordinateLabelInTimezoneStrip to default", () => {
    expect(
      normalizeGeography({
        referenceMode: "greenwich",
        fixedCoordinate: { latitude: 0, longitude: 0, label: "" },
        showFixedCoordinateLabelInTimezoneStrip: "yes" as unknown as boolean,
      }),
    ).toEqual(DEFAULT_GEOGRAPHY_CONFIG);
  });

  it("normalizeDisplayChromeLayout: unusable hourMarkers falls back to defaults", () => {
    expect(normalizeDisplayChromeLayout({ hourMarkers: {} })).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
    expect(
      normalizeDisplayChromeLayout({ hourMarkers: { layout: { sizeMultiplier: 1 } } }),
    ).toEqual(DEFAULT_DISPLAY_CHROME_LAYOUT_CONFIG);
  });

  it("legacy customRepresentationEnabled is ignored; structured realization is canonical", () => {
    const lay = normalizeDisplayChromeLayout({
      hourMarkers: {
        customRepresentationEnabled: false,
        realization: { kind: "text", fontAssetId: "flip-clock", appearance: {} },
        layout: { sizeMultiplier: 1.5 },
      },
    });
    expect(lay.hourMarkers).not.toHaveProperty("customRepresentationEnabled");
    expect(lay.hourMarkers.realization).toEqual({
      kind: "text",
      fontAssetId: "flip-clock",
      appearance: {},
    });
    expect(lay.hourMarkers.layout.sizeMultiplier).toBe(1.5);
  });

  it("assertIsNormalizedLibrationConfig validates structured hourMarkers", () => {
    assertIsNormalizedLibrationConfig(appConfigToV2(DEFAULT_APP_CONFIG));
    assertIsNormalizedLibrationConfig(
      normalizeLibrationConfig({
        ...defaultLibrationConfigV2(),
        chrome: {
          ...defaultLibrationConfigV2().chrome,
          layout: normalizeDisplayChromeLayout({
            hourMarkers: {
              realization: { kind: "text", fontAssetId: "flip-clock", appearance: {} },
              layout: { sizeMultiplier: 1.75 },
            },
          }),
        },
      }),
    );
  });

  it("migrates scene.eclipseTour into data.eventPlayback solar/lunar prefs and omits the old key", () => {
    const base = defaultLibrationConfigV2();
    const migrated = normalizeLibrationConfig({
      ...base,
      data: {
        mode: base.data.mode,
        showDataAnnotations: base.data.showDataAnnotations,
        demoTime: { ...base.data.demoTime },
      },
      scene: {
        ...base.scene!,
        eclipseTour: {
          startDateYmd: "2017-08-01",
          endDateYmd: "2017-09-15",
          includeSolar: true,
          includeLunar: false,
          loop: false,
          leadInId: "2d",
          postWaitId: "6h",
        },
      },
    } as unknown as LibrationConfigV2);
    expect(migrated.data.eventPlayback.startDateYmd).toBe("2017-08-01");
    expect(migrated.data.eventPlayback.endDateYmd).toBe("2017-09-15");
    expect(migrated.data.eventPlayback.solarEnabled).toBe(true);
    expect(migrated.data.eventPlayback.lunarEnabled).toBe(false);
    expect(migrated.data.eventPlayback.milkyWayEnabled).toBe(false);
    expect(migrated.data.eventPlayback.loop).toBe(false);
    expect(migrated.data.eventPlayback.leadInId).toBe("2d");
    expect(migrated.data.eventPlayback.postWaitId).toBe("6h");
    expect("eclipseTour" in (migrated.scene as object)).toBe(false);
  });

  it("dependency boundary: librationConfig.ts imports only appConfig, productFontConstants, and hour-marker adapters", () => {
    const src = librationConfigSource;
    const importFrom = /from\s+["']([^"']+)["']/g;
    const specifiers: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = importFrom.exec(src)) !== null) {
      specifiers.push(m[1]);
    }
    const allowed = new Set([
      "../appConfig",
      "./sceneConfig",
      "../pinRoutes",
      "../emissiveCompositionAssetResolve",
      "../productFontConstants.ts",
      "../topBandHourMarkersPersistenceAdapter.ts",
      "../topBandUtcRealizationCoercion.ts",
      "../../core/eventPlayback/eventPlaybackConfig",
    ]);
    for (const spec of specifiers) {
      expect(allowed.has(spec), `unexpected import ${spec}`).toBe(true);
    }
  });
});
