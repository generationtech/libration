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

import type { ReactElement } from "react";
import {
  DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION,
  EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MAX,
  EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MIN,
  EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MAX,
  EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MIN,
  type EmissiveNightLightsPresentationMode,
  type MoonlightPresentationMode,
  type SceneConfig,
  type SceneEmissiveNightLightsConfig,
  type SceneEmissiveNightLightsPresentationConfig,
} from "../../../config/v2/sceneConfig";
import { ConfigButtonRow, ConfigRangeRow, ConfigSelectRow } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

const MOONLIGHT_OPTIONS: { value: MoonlightPresentationMode; label: string; title: string }[] = [
  { value: "off", label: "Off", title: "No moonlight tint or extra night-side lift." },
  { value: "natural", label: "Natural", title: "Subtle, physically restrained moonlight." },
  { value: "enhanced", label: "Enhanced", title: "Readable moonlight while staying grounded." },
  { value: "illustrative", label: "Illustrative", title: "Stronger, instrument-like moonlight visibility." },
];

const EMISSIVE_NIGHT_LIGHTS_OPTIONS: {
  value: EmissiveNightLightsPresentationMode;
  label: string;
  title: string;
}[] = [
  { value: "off", label: "Off", title: "No city / night-lights radiance in the solar shading illumination raster." },
  {
    value: "natural",
    label: "Natural",
    title: "Restrained emissive read: subtle in twilight, legible deep night; moonlight can soften dominance slightly.",
  },
  {
    value: "enhanced",
    label: "Enhanced",
    title: "Clearer instrument readability for urban cores without unbounded glow.",
  },
  {
    value: "illustrative",
    label: "Illustrative",
    title: "Stronger bounded emissive emphasis for teaching and comparison; still one illumination raster.",
  },
];

export function IlluminationTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const { moonlight, emissiveNightLights: lights } = scene.illumination;
  const lightsOff = lights.mode === "off";

  const editLights =
    edit &&
    ((patch: Partial<SceneEmissiveNightLightsConfig>) =>
      edit((s) => ({
        ...s,
        illumination: {
          ...s.illumination,
          emissiveNightLights: { ...s.illumination.emissiveNightLights, ...patch },
        },
      })));
  const editTuning =
    edit &&
    ((patch: Partial<SceneEmissiveNightLightsPresentationConfig>) =>
      edit((s) => {
        const current = s.illumination.emissiveNightLights;
        return {
          ...s,
          illumination: {
            ...s.illumination,
            emissiveNightLights: {
              ...current,
              presentation: { ...current.presentation, ...patch },
            },
          },
        };
      }));

  return (
    <>
      <p className="config-section__hint">
        Clouds are informational and do not participate in physical illumination.
      </p>
      <ConfigSelectRow<MoonlightPresentationMode>
        label="Moonlight appearance"
        title="How strongly moon phase affects the shaded night map (solar shading layer)."
        value={moonlight.mode}
        options={MOONLIGHT_OPTIONS}
        onChange={
          edit &&
          ((mode) =>
            edit((s) => ({ ...s, illumination: { ...s.illumination, moonlight: { mode } } })))
        }
      />
      <ConfigSelectRow<EmissiveNightLightsPresentationMode>
        label="Night lights (emissive)"
        ariaLabel="Night lights appearance"
        title="Human-made radiance sampled into the solar shading illumination raster (same planetary raster as twilight and moonlight)."
        value={lights.mode}
        options={EMISSIVE_NIGHT_LIGHTS_OPTIONS}
        onChange={editLights && ((mode) => editLights({ mode }))}
      />
      <ConfigRangeRow
        label="Night-light intensity"
        title="Scales emissive contribution after mode policy and solar gates (0–4). Off mode ignores night lights regardless."
        valueLabel="Intensity value (0–4)"
        valueAriaLabel="Night-light intensity value"
        min={EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MIN}
        max={EMISSIVE_NIGHT_LIGHTS_PRESENTATION_INTENSITY_MAX}
        step={0.05}
        disabled={lightsOff}
        value={lights.presentation.intensity}
        fallback={DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION.intensity}
        onChange={editTuning && ((intensity) => editTuning({ intensity }))}
      />
      <ConfigRangeRow
        label="Faint-light lift"
        ariaLabel="Night-light faint-light lift (driver exponent)"
        title="Lower values lift dim JPEG texels more strongly; higher values keep urban hotspots tighter."
        valueLabel="Lift value (0.35–1)"
        valueAriaLabel="Faint-light lift value"
        min={EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MIN}
        max={EMISSIVE_NIGHT_LIGHTS_DRIVER_EXPONENT_MAX}
        step={0.01}
        disabled={lightsOff}
        value={lights.presentation.driverExponent}
        fallback={DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION.driverExponent}
        onChange={editTuning && ((driverExponent) => editTuning({ driverExponent }))}
      >
        <p className="config-section__hint" style={{ marginTop: 0, marginBottom: 0 }}>
          Lower faint-light lift reveals dimmer lights more strongly.
        </p>
      </ConfigRangeRow>
      <ConfigButtonRow
        label="Night-light tuning"
        title="Reset intensity and faint-light lift to defaults (does not change mode or asset id)."
        text="Reset night-light tuning"
        onClick={editTuning && (() => editTuning(DEFAULT_EMISSIVE_NIGHT_LIGHTS_PRESENTATION))}
      />
    </>
  );
}
