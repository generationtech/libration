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

/** @vitest-environment happy-dom */
import { useCallback, useRef, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createLayerRegistryFromConfig } from "../../app/bootstrap";
import { commitWorkingV2Update, deriveAppConfigFromV2 } from "../../app/workingV2Commit";
import { defaultLibrationConfigV2, normalizeLibrationConfig, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  lunarHorizonPresentationFromScene,
  lunarLocusPresentationFromScene,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID,
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION,
  applyLayerEnablementToScene,
} from "../../config/v2/sceneConfig";
import { LayersTab } from "./LayersTab";
import { LAYERS_TOPIC_IDS, type LayersTopicId } from "./layersTopicTypes";
import type { CloudsProvenance } from "../../lifecycle/cloudProvenance";

function selectLayersTopic(topic: LayersTopicId): void {
  fireEvent.change(screen.getByTestId("layers-topic-select"), { target: { value: topic } });
}

function LayersTabHarness({ initial }: { initial: LibrationConfigV2 }) {
  const [config, setConfig] = useState<LibrationConfigV2>(() => normalizeLibrationConfig(initial));
  const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
    setConfig((prev) => {
      const draft = normalizeLibrationConfig(prev);
      updater(draft);
      return normalizeLibrationConfig(draft);
    });
  }, []);
  return (
    <>
      <LayersTab config={config} updateConfig={updateConfig} />
      <pre data-testid="scene-state">{JSON.stringify(config.scene?.baseMap ?? {})}</pre>
      <pre data-testid="illumination-state">{JSON.stringify(config.scene?.illumination ?? null)}</pre>
    </>
  );
}

function readSceneBaseMapState(): {
  id?: string;
  presentationByMapId?: Record<string, { brightness: number; contrast: number; gamma: number; saturation: number }>;
} {
  return JSON.parse(screen.getByTestId("scene-state").textContent ?? "{}");
}

function readIlluminationState(): {
  moonlight?: { mode: string };
  emissiveNightLights?: {
    mode: string;
    assetId: string;
    presentation?: { intensity: number; driverExponent: number };
  };
} | null {
  return JSON.parse(screen.getByTestId("illumination-state").textContent ?? "null");
}

/** Same commit path as {@link App} `updateConfig` → {@link commitWorkingV2Update}. */
function LayersTabCommitHarness({ initial }: { initial: LibrationConfigV2 }) {
  const workingV2Ref = useRef(normalizeLibrationConfig(initial));
  const derivedAppConfigRef = useRef(deriveAppConfigFromV2(workingV2Ref.current));
  const registryRef = useRef(createLayerRegistryFromConfig(derivedAppConfigRef.current));
  const [, bump] = useState(0);
  const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
    commitWorkingV2Update(workingV2Ref, derivedAppConfigRef, registryRef, updater);
    bump((n) => n + 1);
  }, []);
  return (
    <>
      <LayersTab config={workingV2Ref.current} updateConfig={updateConfig} />
      <pre data-testid="committed-illumination">
        {JSON.stringify(workingV2Ref.current.scene?.illumination ?? null)}
      </pre>
      <pre data-testid="committed-layer-rows">
        {JSON.stringify({
          rows: (workingV2Ref.current.scene?.layers ?? []).map((row) => ({
            id: row.id,
            enabled: row.enabled,
          })),
        })}
      </pre>
    </>
  );
}

describe("LayersTab base-map presentation persistence", () => {
  afterEach(() => {
    cleanup();
  });

  it("switching map id restores the selected map family's saved presentation", async () => {
    const user = userEvent.setup();
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: {
        ...defaultLibrationConfigV2().scene!,
        baseMap: {
          ...defaultLibrationConfigV2().scene!.baseMap,
          id: "equirect-world-topography-v1",
          presentationByMapId: {
            "equirect-world-topography-v1": { brightness: 1.1, contrast: 1.1, gamma: 1.1, saturation: 1.1 },
            "equirect-world-geology-v1": { brightness: 1.6, contrast: 1.4, gamma: 1.3, saturation: 0.8 },
          },
        },
      },
    });
    render(<LayersTabHarness initial={initial} />);
    selectLayersTopic("map");

    const styleSelect = screen.getByLabelText("Map style");
    await user.selectOptions(styleSelect, "equirect-world-geology-v1");
    expect((screen.getByTestId("config-bm-pres-brightness-number") as HTMLInputElement).value).toBe("1.60");
    expect(readSceneBaseMapState().id).toBe("equirect-world-geology-v1");
  });

  it("editing display controls updates only the current map id entry", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={defaultLibrationConfigV2()} />);
    selectLayersTopic("map");

    const styleSelect = screen.getByLabelText("Map style");
    await user.selectOptions(styleSelect, "equirect-world-blue-marble-bm-v1");
    const brightnessInput = screen.getByTestId("config-bm-pres-brightness-number");
    await user.clear(brightnessInput);
    await user.type(brightnessInput, "1.25");
    fireEvent.blur(brightnessInput);

    const state = readSceneBaseMapState();
    expect(state.presentationByMapId?.["equirect-world-blue-marble-bm-v1"]?.brightness).toBe(1.25);
    expect(state.presentationByMapId?.["equirect-world-blue-marble-tb-v1"]?.brightness).toBe(1);
  });

  it("reset display affects only the selected map-family entry", async () => {
    const user = userEvent.setup();
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: {
        ...defaultLibrationConfigV2().scene!,
        baseMap: {
          ...defaultLibrationConfigV2().scene!.baseMap,
          id: "equirect-world-topography-v1",
          presentationByMapId: {
            "equirect-world-topography-v1": { brightness: 1.4, contrast: 1.2, gamma: 1.2, saturation: 1.2 },
            "equirect-world-geology-v1": { brightness: 1.7, contrast: 1.4, gamma: 1.3, saturation: 1.1 },
          },
        },
      },
    });
    render(<LayersTabHarness initial={initial} />);
    selectLayersTopic("map");

    await user.click(screen.getByRole("button", { name: "Reset base map display to defaults" }));
    const state = readSceneBaseMapState();
    expect(state.presentationByMapId?.["equirect-world-topography-v1"]).toEqual({
      brightness: 1,
      contrast: 1,
      gamma: 1,
      saturation: 1,
    });
    expect(state.presentationByMapId?.["equirect-world-geology-v1"]).toEqual({
      brightness: 1.7,
      contrast: 1.4,
      gamma: 1.3,
      saturation: 1.1,
    });
  });

  it("emissive night-lights mode change preserves moonlight, assetId, and presentation tuning", async () => {
    const user = userEvent.setup();
    const assetId = "equirect-world-night-lights-viirs-v1";
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: {
        ...defaultLibrationConfigV2().scene!,
        illumination: {
          ...defaultLibrationConfigV2().scene!.illumination,
          moonlight: { mode: "natural" },
          emissiveNightLights: {
            mode: "natural",
            assetId,
            presentation: { intensity: 2.2, driverExponent: 0.42 },
          },
        },
      },
    });
    render(<LayersTabHarness initial={initial} />);
    selectLayersTopic("illumination");

    const sel = screen.getByLabelText("City lights");
    await user.selectOptions(sel, "enhanced");

    const ill = readIlluminationState();
    expect(ill?.moonlight?.mode).toBe("natural");
    expect(ill?.emissiveNightLights?.mode).toBe("enhanced");
    expect(ill?.emissiveNightLights?.assetId).toBe(assetId);
    expect(ill?.emissiveNightLights?.presentation?.intensity).toBe(2.2);
    expect(ill?.emissiveNightLights?.presentation?.driverExponent).toBe(0.42);
  });

  it("Night lights change through commitWorkingV2Update persists scene.illumination in working v2", async () => {
    const user = userEvent.setup();
    const initial = normalizeLibrationConfig(defaultLibrationConfigV2());
    render(<LayersTabCommitHarness initial={initial} />);
    selectLayersTopic("illumination");

    await user.selectOptions(screen.getByLabelText("City lights"), "illustrative");

    const committed = JSON.parse(screen.getByTestId("committed-illumination").textContent ?? "null") as {
      emissiveNightLights?: { mode: string };
    };
    expect(committed?.emissiveNightLights?.mode).toBe("illustrative");
  });

  it("moonlight mode change preserves emissive night-lights fields", async () => {
    const user = userEvent.setup();
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: {
        ...defaultLibrationConfigV2().scene!,
        illumination: {
          ...defaultLibrationConfigV2().scene!.illumination,
          moonlight: { mode: "natural" },
          emissiveNightLights: {
            mode: "illustrative",
            assetId: DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID,
            presentation: { intensity: 1.8, driverExponent: 0.88 },
          },
        },
      },
    });
    render(<LayersTabHarness initial={initial} />);
    selectLayersTopic("illumination");

    await user.selectOptions(screen.getByLabelText("Moonlight appearance"), "enhanced");

    const ill = readIlluminationState();
    expect(ill?.moonlight?.mode).toBe("enhanced");
    expect(ill?.emissiveNightLights?.mode).toBe("illustrative");
    expect(ill?.emissiveNightLights?.assetId).toBe(DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID);
    expect(ill?.emissiveNightLights?.presentation?.intensity).toBe(1.8);
    expect(ill?.emissiveNightLights?.presentation?.driverExponent).toBe(0.88);
  });

  it("renders clear numeric tuning labels and reset control copy", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("illumination");
    expect(screen.getByText("Intensity value (0–4)")).toBeTruthy();
    expect(screen.getByText("Lift value (0.35–1)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reset city light tuning" })).toBeTruthy();
  });

  it("reset night-light tuning restores defaults without changing mode or asset id", async () => {
    const user = userEvent.setup();
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: {
        ...defaultLibrationConfigV2().scene!,
        illumination: {
          ...defaultLibrationConfigV2().scene!.illumination,
          moonlight: { mode: "natural" },
          emissiveNightLights: {
            mode: "enhanced",
            assetId: DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID,
            presentation: { intensity: 3.5, driverExponent: 0.9 },
          },
        },
      },
    });
    render(<LayersTabHarness initial={initial} />);
    selectLayersTopic("illumination");

    await user.click(screen.getByRole("button", { name: "Reset city light tuning" }));

    const ill = readIlluminationState();
    expect(ill?.emissiveNightLights?.mode).toBe("enhanced");
    expect(ill?.emissiveNightLights?.assetId).toBe(DEFAULT_EMISSIVE_NIGHT_LIGHTS_ASSET_ID);
    expect(ill?.emissiveNightLights?.presentation).toEqual({
      ...DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION,
    });
  });
});

describe("LayersTab lunar ground track stroke colors", () => {
  afterEach(() => {
    cleanup();
  });

  it("updates independent past and future colors on the scene row", () => {
    function Harness() {
      const [config, setConfig] = useState(() => normalizeLibrationConfig(defaultLibrationConfigV2()));
      const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
        setConfig((prev) => {
          const draft = normalizeLibrationConfig(prev);
          updater(draft);
          return normalizeLibrationConfig(draft);
        });
      }, []);
      const row = config.scene?.layers.find((l) => l.id === "lunarGroundTrack");
      const params = row?.source.kind === "derived" ? row.source.parameters : {};
      return (
        <>
          <LayersTab config={config} updateConfig={updateConfig} />
          <pre data-testid="lunar-params">{JSON.stringify(params)}</pre>
        </>
      );
    }
    render(<Harness />);
    selectLayersTopic("astronomyPaths");
    const past = screen.getByLabelText("Lunar ground track past color") as HTMLInputElement;
    const future = screen.getByLabelText("Lunar ground track future color") as HTMLInputElement;
    expect(past.value).toBe("#aacdf0");
    expect(future.value).toBe("#aacdf0");
    fireEvent.change(past, { target: { value: "#ff0000" } });
    fireEvent.change(future, { target: { value: "#00ff00" } });
    const params = JSON.parse(screen.getByTestId("lunar-params").textContent ?? "{}") as {
      pastColor?: string;
      futureColor?: string;
    };
    expect(params.pastColor).toBe("#ff0000");
    expect(params.futureColor).toBe("#00ff00");
  });
});

describe("LayersTab Moon and astronomy path styling", () => {
  afterEach(() => {
    cleanup();
  });

  it("sets the lunar horizon's color, thickness, and moonlit area, and hides the locus nodes", () => {
    let current = normalizeLibrationConfig(defaultLibrationConfigV2());
    function Harness() {
      const [config, setConfig] = useState(current);
      current = config;
      const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
        setConfig((prev) => {
          const draft = normalizeLibrationConfig(prev);
          updater(draft);
          return normalizeLibrationConfig(draft);
        });
      }, []);
      return <LayersTab config={config} updateConfig={updateConfig} />;
    }
    render(<Harness />);
    selectLayersTopic("astronomyPaths");
    expect((screen.getByLabelText("Lunar horizon moonlit area") as HTMLInputElement).checked).toBe(true);
    fireEvent.change(screen.getByLabelText("Lunar horizon color"), { target: { value: "#112233" } });
    fireEvent.change(screen.getByLabelText("Lunar horizon thickness"), { target: { value: "thick" } });
    fireEvent.click(screen.getByLabelText("Lunar horizon moonlit area"));
    fireEvent.click(screen.getByLabelText("Lunar locus nodes"));
    expect(lunarLocusPresentationFromScene(current.scene).nodesVisible).toBe(false);
    expect(lunarHorizonPresentationFromScene(current.scene)).toEqual({
      strokeColor: "#112233",
      strokeThickness: "thick",
      moonlitAreaVisible: false,
    });
  });

  it("updates Moon, locus, and analemma styles independently", () => {
    function Harness() {
      const [config, setConfig] = useState(() => normalizeLibrationConfig(defaultLibrationConfigV2()));
      const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
        setConfig((prev) => {
          const draft = normalizeLibrationConfig(prev);
          updater(draft);
          return normalizeLibrationConfig(draft);
        });
      }, []);
      const moon = config.scene?.layers.find((l) => l.id === "sublunarMarker");
      const locus = config.scene?.layers.find((l) => l.id === "lunarLocus");
      const analemma = config.scene?.layers.find((l) => l.id === "solarAnalemma");
      return (
        <>
          <LayersTab config={config} updateConfig={updateConfig} />
          <pre data-testid="moon-params">
            {JSON.stringify(moon?.source.kind === "derived" ? moon.source.parameters : {})}
          </pre>
          <pre data-testid="locus-params">
            {JSON.stringify(locus?.source.kind === "derived" ? locus.source.parameters : {})}
          </pre>
          <pre data-testid="analemma-params">
            {JSON.stringify(analemma?.source.kind === "derived" ? analemma.source.parameters : {})}
          </pre>
        </>
      );
    }
    render(<Harness />);
    selectLayersTopic("moonAndLibration");
    const libColor = screen.getByLabelText("Libration color") as HTMLInputElement;
    expect(libColor.value).toBe("#c5d4e8");
    fireEvent.change(libColor, { target: { value: "#abcdef" } });
    fireEvent.change(screen.getByLabelText("Moon size"), { target: { value: "large" } });
    fireEvent.change(screen.getByLabelText("Libration style"), { target: { value: "crosshair" } });
    selectLayersTopic("astronomyPaths");
    const locusColor = screen.getByLabelText("Lunar locus color") as HTMLInputElement;
    const analemmaColor = screen.getByLabelText("Solar analemma color") as HTMLInputElement;
    expect(locusColor.value).toBe("#c5d4e8");
    expect(analemmaColor.value).toBe("#ffc878");
    fireEvent.change(locusColor, { target: { value: "#112233" } });
    fireEvent.change(analemmaColor, { target: { value: "#fedcba" } });
    fireEvent.change(screen.getByLabelText("Lunar locus thickness"), { target: { value: "thick" } });
    fireEvent.change(screen.getByLabelText("Solar analemma thickness"), { target: { value: "thin" } });
    const moon = JSON.parse(screen.getByTestId("moon-params").textContent ?? "{}") as Record<string, unknown>;
    const locus = JSON.parse(screen.getByTestId("locus-params").textContent ?? "{}") as Record<string, unknown>;
    const analemma = JSON.parse(screen.getByTestId("analemma-params").textContent ?? "{}") as Record<
      string,
      unknown
    >;
    expect(moon.librationColor).toBe("#abcdef");
    expect(moon.size).toBe("large");
    expect(moon.librationStyle).toBe("crosshair");
    expect(moon.librationOrientation).toBe("observer");
    expect(moon.librationUseReferenceCity).toBe(true);
    selectLayersTopic("moonAndLibration");
    fireEvent.change(screen.getByLabelText("Libration orientation"), { target: { value: "map" } });
    expect((screen.getByLabelText("Use reference city") as HTMLInputElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Libration orientation"), { target: { value: "observer" } });
    fireEvent.click(screen.getByLabelText("Use reference city"));
    const moonAfter = JSON.parse(screen.getByTestId("moon-params").textContent ?? "{}") as Record<
      string,
      unknown
    >;
    expect(moonAfter.librationOrientation).toBe("observer");
    expect(moonAfter.librationUseReferenceCity).toBe(false);
    expect(moonAfter.librationColor).toBe("#abcdef");
    const locusAfter = JSON.parse(screen.getByTestId("locus-params").textContent ?? "{}") as Record<
      string,
      unknown
    >;
    const analemmaAfter = JSON.parse(screen.getByTestId("analemma-params").textContent ?? "{}") as Record<
      string,
      unknown
    >;
    expect(locusAfter.strokeColor).toBe("#112233");
    expect(analemmaAfter.strokeColor).toBe("#fedcba");
    expect(locus.strokeColor).toBe("#112233");
    expect(locus.strokeThickness).toBe("thick");
    expect(analemma.strokeColor).toBe("#fedcba");
    expect(analemma.strokeThickness).toBe("thin");
    expect(moon.librationColor).not.toBe(locus.strokeColor);
    expect(locus.strokeColor).not.toBe(analemma.strokeColor);
  });
});

describe("LayersTab eclipse alignment", () => {
  afterEach(() => {
    cleanup();
  });

  it("defaults alignment on and can disable the beam without turning off Solar eclipses", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const master = screen.getByLabelText("Eclipse alignment effects") as HTMLInputElement;
    const solarBeam = screen.getByLabelText("Solar alignment beam") as HTMLInputElement;
    const lunarCue = screen.getByLabelText("Lunar Earth-shadow cue") as HTMLInputElement;
    const intensity = screen.getByLabelText("Alignment intensity") as HTMLSelectElement;
    expect(master.checked).toBe(true);
    expect(solarBeam.checked).toBe(true);
    expect(lunarCue.checked).toBe(true);
    expect(intensity.value).toBe("normal");
    await user.click(master);
    expect(master.checked).toBe(false);
    selectLayersTopic("layerMasters");
    const solar = screen.getByLabelText("Solar eclipses") as HTMLInputElement;
    expect(solar.checked).toBe(true);
    await user.click(solar);
    expect(solar.checked).toBe(false);
    selectLayersTopic("eclipse");
    expect((screen.getByLabelText("Eclipse alignment effects") as HTMLInputElement).checked).toBe(false);
  });
});

describe("LayersTab reference-city eclipse circumstances", () => {
  afterEach(() => {
    cleanup();
  });

  it("defaults details and chrome status on and can disable them independently of Solar eclipses", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const details = screen.getByLabelText("Reference-city eclipse details") as HTMLInputElement;
    const chrome = screen.getByLabelText("Persistent eclipse status") as HTMLInputElement;
    expect(details.checked).toBe(true);
    expect(chrome.checked).toBe(true);
    await user.click(details);
    await user.click(chrome);
    expect(details.checked).toBe(false);
    expect(chrome.checked).toBe(false);
    selectLayersTopic("layerMasters");
    const solar = screen.getByLabelText("Solar eclipses") as HTMLInputElement;
    expect(solar.checked).toBe(true);
    await user.click(solar);
    expect(solar.checked).toBe(false);
    selectLayersTopic("eclipse");
    expect((screen.getByLabelText("Reference-city eclipse details") as HTMLInputElement).checked).toBe(
      false,
    );
  });

  it("keeps Layers eclipse controls-only during an active solar event", () => {
    const initial = normalizeLibrationConfig(defaultLibrationConfigV2());
    initial.scene = applyLayerEnablementToScene(initial.scene, { solarEclipse: true });
    function Harness() {
      const [config, setConfig] = useState(initial);
      return (
        <LayersTab
          config={config}
          updateConfig={(updater) => {
            const draft = normalizeLibrationConfig(config);
            updater(draft);
            setConfig(normalizeLibrationConfig(draft));
          }}
          productInstantMs={Date.parse("2024-04-08T18:17:15.000Z")}
        />
      );
    }
    render(<Harness />);
    selectLayersTopic("eclipse");
    expect(screen.queryByTestId("eclipse-event-information")).toBeNull();
    expect(screen.queryByTestId("eclipse-circumstances-details")).toBeNull();
    expect(screen.getByLabelText("Event information")).toBeTruthy();
    expect(screen.getByLabelText("Reference-city eclipse details")).toBeTruthy();
  });
});

describe("LayersTab eclipse product polish", () => {
  afterEach(() => {
    cleanup();
  });

  it("disables solar forecast children when horizon is live only", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const horizon = screen.getByLabelText("Solar forecast horizon") as HTMLSelectElement;
    await user.selectOptions(horizon, "0");
    expect((screen.getByLabelText("Forecast corridor") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Forecast partial region") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("Forecast partial region") as HTMLInputElement).title).toMatch(
      /Hidden once the eclipse begins/,
    );
    expect((screen.getByLabelText("Live central line") as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText("Active eclipse shading") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Eclipse shading intensity") as HTMLSelectElement).value).toBe("normal");
  });

  it("defaults lunar forecast horizon to 7 days and keeps remaining lunar controls enabled when live only", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("layerMasters");
    const lunar = screen.getByLabelText("Lunar eclipses") as HTMLInputElement;
    expect(lunar.checked).toBe(true);
    selectLayersTopic("eclipse");
    const horizon = screen.getByLabelText("Lunar forecast horizon") as HTMLSelectElement;
    expect(horizon.value).toBe("7");
    expect(screen.queryByLabelText("Moon-visible region")).toBeNull();
    expect(screen.queryByLabelText("Moon-visible boundary")).toBeNull();
    expect(screen.queryByLabelText("Upcoming Moon-visible region")).toBeNull();
    expect(screen.queryByLabelText("Upcoming Moon-visible boundary")).toBeNull();
    expect(screen.queryByLabelText("Lunar visibility opacity")).toBeNull();
    expect((screen.getByLabelText("Lunar eclipse visibility footprint") as HTMLInputElement).checked).toBe(
      true,
    );
    expect((screen.getByLabelText("Lunar visibility footprint color") as HTMLInputElement).value).toBe(
      "#6a9aa8",
    );
    expect((screen.getByLabelText("Lunar visibility footprint thickness") as HTMLSelectElement).value).toBe(
      "normal",
    );
    expect(screen.getByLabelText("Lunar visibility footprint color").getAttribute("title")).toBe(
      "Color of the event-wide lunar eclipse visibility boundary.",
    );
    expect((screen.getByLabelText("Earth's shadow on the Moon") as HTMLInputElement).checked).toBe(
      true,
    );
    await user.selectOptions(horizon, "0");
    expect((screen.getByLabelText("Earth's shadow on the Moon") as HTMLInputElement).disabled).toBe(
      false,
    );
    expect((screen.getByLabelText("Lunar eclipse visibility footprint") as HTMLInputElement).disabled).toBe(
      false,
    );
    expect((screen.getByLabelText("Lunar Earth-shadow cue") as HTMLInputElement).disabled).toBe(false);
  });

  it("changes lunar visibility footprint color independently of thickness", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const color = screen.getByLabelText("Lunar visibility footprint color") as HTMLInputElement;
    const thickness = screen.getByLabelText("Lunar visibility footprint thickness") as HTMLSelectElement;
    expect(color.disabled).toBe(false);
    fireEvent.change(color, { target: { value: "#ff00ff" } });
    expect(color.value).toBe("#ff00ff");
    expect(thickness.value).toBe("normal");
    fireEvent.change(thickness, { target: { value: "thick" } });
    expect(thickness.value).toBe("thick");
    expect(color.value).toBe("#ff00ff");
    const footprint = screen.getByLabelText("Lunar eclipse visibility footprint") as HTMLInputElement;
    await user.click(footprint);
    expect(footprint.checked).toBe(false);
    expect(color.disabled).toBe(true);
    expect(thickness.disabled).toBe(true);
  });

  it("keeps event labels independent of event information", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const info = screen.getByLabelText("Event information") as HTMLInputElement;
    const labels = screen.getByLabelText("Event labels") as HTMLInputElement;
    expect(info.checked).toBe(true);
    expect(labels.checked).toBe(true);
    await user.click(info);
    expect(info.checked).toBe(false);
    expect(labels.checked).toBe(true);
    await user.click(labels);
    expect(labels.checked).toBe(false);
    expect(info.checked).toBe(false);
  });

  it("does not leak solar forecast color into lunar shadow-axis color", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const solarColor = screen.getByLabelText("Solar forecast color") as HTMLInputElement;
    const lunarColor = screen.getByLabelText("Lunar shadow-axis color") as HTMLInputElement;
    const beforeLunar = lunarColor.value;
    fireEvent.change(solarColor, { target: { value: "#112233" } });
    expect(solarColor.value).toBe("#112233");
    expect(lunarColor.value).toBe(beforeLunar);
  });

  it("defaults the live eclipse position marker on with size and color controls", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    const toggle = screen.getByLabelText("Live eclipse position") as HTMLInputElement;
    const size = screen.getByLabelText("Live position size") as HTMLSelectElement;
    const color = screen.getByLabelText("Live position color") as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    expect(size.value).toBe("normal");
    expect(color.value).toBe("#d45a3c");
    await user.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(size.disabled).toBe(true);
    expect(color.disabled).toBe(true);
  });
});

describe("LayersTab topic navigation", () => {
  afterEach(() => {
    cleanup();
  });

  it("defaults to Show or hide and unmounts other topics", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    expect(screen.getByTestId("layers-topic-select")).toHaveValue("layerMasters");
    expect(screen.getByTestId("layers-topic-layer-masters")).toBeInTheDocument();
    expect(screen.getByLabelText("Solar eclipses")).toBeInTheDocument();
    expect(screen.queryByLabelText("Map style")).toBeNull();
    expect(screen.queryByLabelText("Moonlight appearance")).toBeNull();
    expect(screen.queryByLabelText("Event information")).toBeNull();
    expect(screen.queryByLabelText("Libration color")).toBeNull();
    expect(screen.queryByLabelText("Overlay night emphasis")).toBeNull();
  });

  it("switching topics unmounts the previous topic and does not mutate config", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    const solar = screen.getByLabelText("Solar eclipses") as HTMLInputElement;
    expect(solar.checked).toBe(true);
    await user.click(solar);
    expect(solar.checked).toBe(false);
    const illuminationBefore = screen.getByTestId("illumination-state").textContent;
    selectLayersTopic("map");
    expect(screen.queryByTestId("layers-topic-layer-masters")).toBeNull();
    expect(screen.getByTestId("layers-topic-map")).toBeInTheDocument();
    expect(screen.getByLabelText("Map style")).toBeInTheDocument();
    selectLayersTopic("layerMasters");
    expect((screen.getByLabelText("Solar eclipses") as HTMLInputElement).checked).toBe(false);
    expect(screen.getByTestId("illumination-state").textContent).toBe(illuminationBefore);
  });

  it("Advanced topic shows overlay-readability pilots and not layer masters", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("advanced");
    expect(screen.getByTestId("layers-topic-advanced")).toBeInTheDocument();
    expect(screen.getByLabelText("Overlay night emphasis")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset all overlays" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Solar eclipses")).toBeNull();
    expect(screen.queryByLabelText("Moonlight appearance")).toBeNull();
  });

  it("keeps Show or hide default, topic order, and sticky selector outside the heading", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    const select = screen.getByTestId("layers-topic-select") as HTMLSelectElement;
    expect(select).toHaveValue("layerMasters");
    expect([...select.options].map((option) => option.value)).toEqual([...LAYERS_TOPIC_IDS]);
    const nav = screen.getByTestId("layers-topic-nav");
    expect(nav.classList.contains("config-topic-nav")).toBe(true);
    expect(nav.querySelector("#config-layers-topic")).toBe(select);
    expect(screen.getByRole("heading", { name: "Scene layers" }).closest(".config-topic-nav")).toBeNull();
  });

  it("resets the tab-panel scroll on topic change but not on setting edits", () => {
    render(
      <div className="config-tab-panel" data-testid="layers-scroll-host">
        <LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />
      </div>,
    );
    const host = screen.getByTestId("layers-scroll-host");
    let scrollTopValue = 0;
    Object.defineProperty(host, "scrollTop", {
      configurable: true,
      get: () => scrollTopValue,
      set: (next: number) => {
        scrollTopValue = next;
      },
    });

    selectLayersTopic("advanced");
    expect(scrollTopValue).toBe(0);
    expect(screen.getByTestId("layers-topic-advanced")).toBeInTheDocument();

    scrollTopValue = 420;
    const veil = screen.getByLabelText("Overlay night emphasis") as HTMLInputElement;
    fireEvent.change(veil, { target: { value: "0.4" } });
    expect(veil.value).toBe("0.4");
    expect(scrollTopValue).toBe(420);
    const illuminationAfterEdit = screen.getByTestId("illumination-state").textContent;

    selectLayersTopic("moonAndLibration");
    expect(scrollTopValue).toBe(0);
    expect(screen.getByTestId("layers-topic-moon-and-libration")).toBeInTheDocument();
    expect(screen.queryByTestId("layers-topic-advanced")).toBeNull();
    expect(screen.getByTestId("illumination-state").textContent).toBe(illuminationAfterEdit);
  });

  it("Space objects topic exists after Astronomy paths and does not mutate config", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    const select = screen.getByTestId("layers-topic-select") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual([...LAYERS_TOPIC_IDS]);
    expect(LAYERS_TOPIC_IDS).toEqual([
      "layerMasters",
      "map",
      "illumination",
      "eclipse",
      "moonAndLibration",
      "astronomyPaths",
      "daylight",
      "spaceObjects",
      "places",
      "earth",
      "time",
      "earthquakes",
      "weather",
      "sea",
      "landRisk",
      "advanced",
    ]);
    const illuminationBefore = screen.getByTestId("illumination-state").textContent;
    selectLayersTopic("spaceObjects");
    expect(screen.queryByTestId("layers-topic-layer-masters")).toBeNull();
    expect(screen.getByTestId("layers-topic-space-objects")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "International Space Station (ISS)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Planets" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Milky Way" })).toBeInTheDocument();
    expect(screen.getByLabelText("Orbit track")).toBeInTheDocument();
    expect(screen.getByLabelText("Mercury", { exact: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Mercury locus")).toBeInTheDocument();
    expect(screen.getByLabelText("ISS symbol")).toBeInTheDocument();
    expect(screen.queryByLabelText("Solar eclipses")).toBeNull();
    expect(screen.getByTestId("illumination-state").textContent).toBe(illuminationBefore);
  });

  it("sets how volcanoes look beside the earthquakes, and says what is known of them", () => {
    render(<LayersTabHarness initial={defaultLibrationConfigV2()} />);
    selectLayersTopic("earthquakes");
    const names = screen.getByLabelText("Volcano names");
    expect(names).toBeChecked();
    fireEvent.click(names);
    expect(names).not.toBeChecked();
    expect(screen.getByTestId("volcano-topic-status").textContent).toMatch(/^Turn on Volcanoes/);
    const resting = screen.getByLabelText("Resting volcanoes");
    expect(resting).not.toBeChecked();
    expect(screen.queryByText(/^Small marks for all others/)).toBeNull();
    fireEvent.click(resting);
    expect(resting).toBeChecked();
    expect(screen.getByText(/^Small marks for all others/)).toBeInTheDocument();
    cleanup();
    render(
      <LayersTab
        config={defaultLibrationConfigV2()}
        updateConfig={() => {}}
        volcanoStatus={{ hint: "shown", count: 36 }}
      />,
    );
    expect(screen.getByTestId("volcano-status-hint").textContent).toMatch(/^36 volcanoes/);
  });

  it("sets which floods are drawn, and says what is known of them", () => {
    render(<LayersTabHarness initial={defaultLibrationConfigV2()} />);
    selectLayersTopic("earthquakes");
    const severeOnly = screen.getByLabelText("Severe floods only");
    expect(severeOnly).not.toBeChecked();
    fireEvent.click(severeOnly);
    expect(severeOnly).toBeChecked();
    fireEvent.click(screen.getByLabelText("Countries of floods"));
    expect(screen.getByLabelText("Countries of floods")).not.toBeChecked();
    expect(screen.getByLabelText("Color key of floods").children).toHaveLength(3);
    expect(screen.getByTestId("flood-topic-status").textContent).toMatch(/^Turn on Floods/);
    cleanup();
    render(
      <LayersTab
        config={defaultLibrationConfigV2()}
        updateConfig={() => {}}
        floodStatus={{ hint: "shown", count: 16 }}
      />,
    );
    expect(screen.getByTestId("flood-status-hint").textContent).toMatch(/^16 floods/);
  });

  it("Earthquakes topic exists after Space objects and owns local filters", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    const select = screen.getByTestId("layers-topic-select") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toContain("earthquakes");
    const illuminationBefore = screen.getByTestId("illumination-state").textContent;
    selectLayersTopic("earthquakes");
    expect(screen.getByTestId("layers-topic-earthquakes")).toBeInTheDocument();
    expect(
      screen.getByText(/Recent earthquakes, volcanoes that erupt or rest, floods, and fires seen from space\./),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Minimum magnitude")).toHaveValue("2.5");
    expect(screen.getByLabelText("Maximum age")).toHaveValue("24h");
    expect(screen.getByLabelText("Earthquakes only")).toBeChecked();
    expect(screen.getByLabelText("Show earthquake labels")).toBeChecked();
    expect(screen.getByLabelText("Label minimum magnitude")).toHaveValue("4");
    expect(screen.getByLabelText("Show label on hover")).toBeChecked();
    expect(screen.getByTestId("earthquake-topic-status").textContent).toMatch(
      /Turn on Earthquakes under Show or hide/,
    );
    await user.selectOptions(screen.getByLabelText("Minimum magnitude"), "4");
    expect(screen.getByLabelText("Minimum magnitude")).toHaveValue("4");
    await user.click(screen.getByLabelText("Show label on hover"));
    expect(screen.getByLabelText("Show label on hover")).not.toBeChecked();
    expect(screen.getByTestId("illumination-state").textContent).toBe(illuminationBefore);
    expect(screen.queryByLabelText("Orbit track")).toBeNull();
  });

  it("Weather topic exists after Earthquakes and owns Cloud opacity plus status", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    const select = screen.getByTestId("layers-topic-select") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toContain("weather");
    const illuminationBefore = screen.getByTestId("illumination-state").textContent;
    selectLayersTopic("weather");
    expect(screen.getByTestId("layers-topic-weather")).toBeInTheDocument();
    expect(screen.getByLabelText("Cloud opacity")).toBeInTheDocument();
    expect(screen.getByTestId("clouds-topic-status").textContent).toMatch(
      /Turn on Clouds under Show or hide/,
    );
    expect(screen.queryByText(/Radar/)).toBeNull();
    expect(screen.queryByLabelText("Cloud participation in illumination")).toBeNull();
    expect(screen.queryByLabelText(/NASA/i)).toBeNull();
    expect(screen.queryByLabelText(/EUMETSAT/i)).toBeNull();
    expect(screen.queryByLabelText(/provider/i)).toBeNull();
    expect(screen.getByTestId("illumination-state").textContent).toBe(illuminationBefore);
  });

  it("Weather topic lists visible sector observation ages for a composite", () => {
    const provenance: CloudsProvenance = {
      origin: "live",
      acquiredAtMs: 1,
      validTimeMs: 1,
      observationAgeMs: 5 * 60_000,
      freshnessBand: "fresh",
      coverageKind: "global",
      providerKind: "composite",
      versionId: "t",
      newestObservationTimeMs: 1,
      oldestObservationTimeMs: 1 - 12 * 60_000,
      statusSectorIds: ["goes-east", "goes-west"],
      components: [
        {
          sectorId: "goes-east",
          providerKind: "gibs-goes-east",
          observationTimeMs: 1,
          acquiredAtMs: 1,
          observationAgeMs: 5 * 60_000,
          freshnessBand: "fresh",
        },
        {
          sectorId: "goes-west",
          providerKind: "gibs-goes-west",
          observationTimeMs: 1 - 12 * 60_000,
          acquiredAtMs: 1,
          observationAgeMs: 12 * 60_000,
          freshnessBand: "fresh",
        },
      ],
    };
    render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        cloudsConfigStatusHint="recent"
        cloudsProvenance={provenance}
      />,
    );
    selectLayersTopic("weather");
    expect(screen.getByTestId("clouds-topic-status").textContent).toMatch(/5–17 min/);
    expect(screen.getByTestId("clouds-observation-components").textContent).toMatch(
      /GOES-East/,
    );
    expect(screen.getByTestId("clouds-observation-components").textContent).toMatch(
      /GOES-West/,
    );
  });

  it("Earthquakes topic shows live-only copy in historical Demo", () => {
    const initial = normalizeLibrationConfig({
      ...defaultLibrationConfigV2(),
      scene: applyLayerEnablementToScene(defaultLibrationConfigV2().scene, { earthquakes: true }),
    });
    render(<LayersTab config={initial} productTimeLiveEnough={false} />);
    selectLayersTopic("earthquakes");
    expect(screen.getByTestId("earthquake-topic-status").textContent).toBe(
      "Live data is hidden while another time is shown.",
    );
  });

  it("Earthquakes topic shows live status without calling it a fixture", () => {
    render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        earthquakeConfigStatusHint="live"
      />,
    );
    selectLayersTopic("earthquakes");
    expect(screen.getByTestId("earthquake-topic-status").textContent).toBe(
      "Earthquake data live",
    );
  });

  it("ISS presentation controls persist and disable track children when orbit track is off", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("spaceObjects");
    const track = screen.getByLabelText("Orbit track") as HTMLInputElement;
    const past = screen.getByLabelText("Track past") as HTMLInputElement;
    const pastDuration = screen.getByLabelText("Past horizon") as HTMLSelectElement;
    const glyph = screen.getByLabelText("ISS symbol") as HTMLSelectElement;
    const label = screen.getByLabelText("Show ISS label") as HTMLInputElement;
    expect(track.checked).toBe(true);
    expect(past.checked).toBe(true);
    expect(pastDuration.value).toBe("60m");
    expect(glyph.value).toBe("dot");
    expect(screen.getByLabelText("ISS dot color")).toBeInTheDocument();
    expect(screen.queryByLabelText("ISS symbol color")).toBeNull();
    expect(label.checked).toBe(true);

    await user.selectOptions(glyph, "silhouette");
    expect(glyph.value).toBe("silhouette");
    expect(screen.queryByLabelText("ISS dot color")).toBeNull();
    expect(screen.getByLabelText("ISS symbol color")).toBeInTheDocument();

    selectLayersTopic("advanced");
    expect(screen.getByTestId("layers-topic-advanced")).toBeInTheDocument();
    selectLayersTopic("spaceObjects");
    expect((screen.getByLabelText("ISS symbol") as HTMLSelectElement).value).toBe("silhouette");

    const trackAfterNav = screen.getByLabelText("Orbit track") as HTMLInputElement;
    const pastAfterNav = screen.getByLabelText("Track past") as HTMLInputElement;
    const pastDurationAfterNav = screen.getByLabelText("Past horizon") as HTMLSelectElement;
    await user.click(trackAfterNav);
    expect(trackAfterNav.checked).toBe(false);
    expect(pastAfterNav.disabled).toBe(true);
    expect(pastDurationAfterNav.disabled).toBe(true);
    expect((screen.getByLabelText("Orbit line thickness") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText("ISS symbol") as HTMLSelectElement).disabled).toBe(false);
  });

  it("Planets per-body locus toggles persist independently of body enable", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("spaceObjects");
    const mercury = screen.getByLabelText("Mercury", { exact: true }) as HTMLInputElement;
    const mercuryLocus = screen.getByLabelText("Mercury locus") as HTMLInputElement;
    expect(mercury.checked).toBe(false);
    expect(mercuryLocus.checked).toBe(false);
    expect(mercuryLocus.disabled).toBe(true);

    await user.click(mercury);
    expect(mercury.checked).toBe(true);
    expect(mercuryLocus.disabled).toBe(false);
    await user.click(mercuryLocus);
    expect(mercuryLocus.checked).toBe(true);

    await user.click(mercury);
    expect(mercury.checked).toBe(false);
    expect(mercuryLocus.disabled).toBe(true);
    expect(mercuryLocus.checked).toBe(true);

    await user.click(mercury);
    expect(mercury.checked).toBe(true);
    expect(mercuryLocus.checked).toBe(true);
  });

  it("Milky Way master enables structure controls and persists band width", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("spaceObjects");
    const master = screen.getByLabelText("Show Milky Way") as HTMLInputElement;
    const plane = screen.getByLabelText("Show Galactic plane") as HTMLInputElement;
    const width = screen.getByLabelText("Band width") as HTMLSelectElement;
    expect(master.checked).toBe(false);
    expect(plane.disabled).toBe(true);
    expect(width.disabled).toBe(true);

    await user.click(master);
    expect(master.checked).toBe(true);
    expect(plane.disabled).toBe(false);
    expect(plane.checked).toBe(true);
    expect(width.disabled).toBe(false);
    expect(width.value).toBe("normal");
    await user.selectOptions(width, "wide");
    expect(width.value).toBe("wide");

    selectLayersTopic("advanced");
    selectLayersTopic("spaceObjects");
    expect((screen.getByLabelText("Band width") as HTMLSelectElement).value).toBe("wide");
    expect((screen.getByLabelText("Show Milky Way") as HTMLInputElement).checked).toBe(true);
    const contours = screen.getByLabelText("Show Galactic-center altitude contours") as HTMLInputElement;
    expect(contours.checked).toBe(false);
    expect(contours.disabled).toBe(false);
    expect((screen.getByLabelText("Show contour values") as HTMLInputElement).disabled).toBe(true);
    await user.click(contours);
    expect(contours.checked).toBe(true);
    const values = screen.getByLabelText("Show contour values") as HTMLInputElement;
    expect(values.checked).toBe(true);
    expect(values.disabled).toBe(false);
    expect((screen.getByLabelText("Show 60° contour") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Show horizon / 0°") as HTMLInputElement).checked).toBe(false);
  });

  it("Milky Way viewing-event controls are independent of the overlay master", async () => {
    const user = userEvent.setup();
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("spaceObjects");
    const master = screen.getByLabelText("Show Milky Way") as HTMLInputElement;
    const events = screen.getByLabelText("Enable Milky Way viewing events") as HTMLInputElement;
    const labels = screen.getByLabelText("Show viewing-event labels") as HTMLInputElement;
    const footprint = screen.getByLabelText("Show viewing footprint") as HTMLInputElement;
    expect(master.checked).toBe(false);
    expect(events.checked).toBe(false);
    expect(events.disabled).toBe(false);
    expect(labels.disabled).toBe(true);
    expect(footprint.disabled).toBe(true);
    expect(screen.queryByLabelText("Show Viewing windows")).toBeNull();
    expect(screen.queryByLabelText("Show Strong windows")).toBeNull();
    expect(screen.queryByLabelText("Show Prime windows")).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to next Prime window" })).toBeNull();

    await user.click(events);
    expect(events.checked).toBe(true);
    expect(master.checked).toBe(false);
    expect(labels.disabled).toBe(false);
    expect(labels.checked).toBe(true);
    expect(footprint.disabled).toBe(false);
    expect(footprint.checked).toBe(true);
    expect((screen.getByLabelText("Event label advance notice") as HTMLSelectElement).value).toBe("2d");
  });
});

describe("LayersTab live overlay masters", () => {
  afterEach(() => {
    cleanup();
  });

  it("toggles clouds/IR, earthquakes, and ISS through commitWorkingV2Update", async () => {
    const user = userEvent.setup();
    render(<LayersTabCommitHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);

    const clouds = screen.getByLabelText("Clouds") as HTMLInputElement;
    const quakes = screen.getByLabelText("Earthquakes") as HTMLInputElement;
    const iss = screen.getByLabelText("ISS orbital track") as HTMLInputElement;
    expect(clouds.checked).toBe(false);
    expect(quakes.checked).toBe(false);
    expect(iss.checked).toBe(false);

    await user.click(quakes);
    expect(quakes.checked).toBe(true);
    let dumped = JSON.parse(screen.getByTestId("committed-layer-rows").textContent ?? "{}") as {
      rows: Array<{ id: string; enabled: boolean }>;
    };
    expect(dumped.rows.find((r) => r.id === "earthquakes")?.enabled).toBe(true);
    expect(dumped.rows.find((r) => r.id === "globalCloudsIr")?.enabled).toBe(false);
    expect(dumped.rows.find((r) => r.id === "orbitalTracks")?.enabled).toBe(false);

    await user.click(clouds);
    await user.click(iss);
    dumped = JSON.parse(screen.getByTestId("committed-layer-rows").textContent ?? "{}");
    expect(dumped.rows.find((r) => r.id === "globalCloudsIr")?.enabled).toBe(true);
    expect(dumped.rows.find((r) => r.id === "orbitalTracks")?.enabled).toBe(true);

    await user.click(quakes);
    dumped = JSON.parse(screen.getByTestId("committed-layer-rows").textContent ?? "{}");
    expect(dumped.rows.find((r) => r.id === "earthquakes")?.enabled).toBe(false);
    expect(dumped.rows.find((r) => r.id === "globalCloudsIr")?.enabled).toBe(true);
  });

  it("shows live-only suppression hint when product time is not live-enough without disabling enablement", () => {
    render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        updateConfig={() => undefined}
        productTimeLiveEnough={false}
      />,
    );
    expect(screen.getByTestId("live-only-suppressed-hint").textContent).toMatch(
      /Live data is hidden/,
    );
    const quakes = screen.getByLabelText("Earthquakes") as HTMLInputElement;
    expect(quakes.disabled).toBe(false);
    expect(quakes.checked).toBe(false);
  });

  it("does not show the live-only hint when product time is live-enough", () => {
    render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        productTimeLiveEnough={true}
      />,
    );
    expect(screen.queryByTestId("live-only-suppressed-hint")).toBeNull();
  });

  it("shows ISS unavailable and degraded hints on Show or hide", () => {
    const { unmount } = render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        productTimeLiveEnough={true}
        issConfigStatusHint="unavailable"
      />,
    );
    expect(screen.getByTestId("iss-status-hint").textContent).toMatch(
      /ISS orbital track is unavailable/,
    );
    unmount();

    const { unmount: unmountDegraded } = render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        productTimeLiveEnough={true}
        issConfigStatusHint="degraded"
      />,
    );
    expect(screen.getByTestId("iss-status-hint").textContent).toMatch(
      /ISS orbital track is degraded/,
    );
    unmountDegraded();

    render(
      <LayersTab
        config={normalizeLibrationConfig(defaultLibrationConfigV2())}
        productTimeLiveEnough={true}
        issConfigStatusHint="loading"
      />,
    );
    expect(screen.getByTestId("iss-status-hint").textContent).toMatch(
      /ISS orbital track is loading/,
    );
  });
});

describe("LayersTab Eclipse topic has no playback", () => {
  afterEach(() => {
    cleanup();
  });

  it("does not render Eclipse Tour playback controls under Layers", () => {
    render(<LayersTabHarness initial={normalizeLibrationConfig(defaultLibrationConfigV2())} />);
    selectLayersTopic("eclipse");
    expect(screen.queryByTestId("eclipse-tour-section")).toBeNull();
    expect(screen.queryByText("Eclipse Tour")).toBeNull();
    expect(screen.queryByRole("button", { name: "Start Eclipse Tour" })).toBeNull();
  });
});
