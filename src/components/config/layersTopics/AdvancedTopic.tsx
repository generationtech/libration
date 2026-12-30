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
  DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION,
  OVERLAY_READABILITY_LIFT_MULT_MAX,
  OVERLAY_READABILITY_LIFT_MULT_MIN,
  OVERLAY_READABILITY_VEIL_SCALE_MAX,
  OVERLAY_READABILITY_VEIL_SCALE_MIN,
  SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS,
  applyOverlayReadabilityToScene,
  applyPerLayerOverlayReadabilityToScene,
  perLayerOverlayReadabilityFromScene,
  type SceneConfig,
  type SceneOverlayReadabilityPerLayerPilotKey,
  type SceneOverlayReadabilityPresentationConfig,
} from "../../../config/v2/sceneConfig";
import { ConfigButtonRow, ConfigRangeRow } from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

/** Wording for each layer that can be tuned on its own. */
const PER_LAYER_WORDING: Record<
  SceneOverlayReadabilityPerLayerPilotKey,
  { name: string; target: string; accessibleName?: string }
> = {
  grid: { name: "Grid", target: "the lat/lon grid", accessibleName: "Latitude longitude grid" },
  solarAnalemma: { name: "Solar analemma", target: "the solar analemma" },
  subsolarMarker: { name: "Subsolar marker", target: "the subsolar marker" },
  sublunarMarker: { name: "Sublunar marker", target: "the sublunar marker" },
  cityPins: { name: "City pins", target: "city pins" },
  staticEquirectOverlay: { name: "Map image", target: "the map image overlay" },
};

type EditReadability = (patch: Partial<SceneOverlayReadabilityPresentationConfig>) => void;

function VeilAndLiftRows(props: {
  presentation: SceneOverlayReadabilityPresentationConfig;
  edit?: EditReadability;
  veil: { label: string; ariaLabel: string; valueAriaLabel: string; title: string };
  lift: { label: string; ariaLabel: string; valueAriaLabel: string; title: string };
}): ReactElement {
  const { presentation, edit, veil, lift } = props;
  return (
    <>
      <ConfigRangeRow
        {...veil}
        valueLabel="Value (0–1.5)"
        min={OVERLAY_READABILITY_VEIL_SCALE_MIN}
        max={OVERLAY_READABILITY_VEIL_SCALE_MAX}
        step={0.05}
        value={presentation.readabilityVeilScale01}
        fallback={DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION.readabilityVeilScale01}
        onChange={edit && ((readabilityVeilScale01) => edit({ readabilityVeilScale01 }))}
      />
      <ConfigRangeRow
        {...lift}
        valueLabel="Value (0.65–1.35)"
        min={OVERLAY_READABILITY_LIFT_MULT_MIN}
        max={OVERLAY_READABILITY_LIFT_MULT_MAX}
        step={0.01}
        value={presentation.overlayLiftMultiplier01}
        fallback={DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION.overlayLiftMultiplier01}
        onChange={edit && ((overlayLiftMultiplier01) => edit({ overlayLiftMultiplier01 }))}
      />
    </>
  );
}

function PerLayerRows(props: {
  layer: SceneOverlayReadabilityPerLayerPilotKey;
  scene: SceneConfig;
  edit?: EditScene;
}): ReactElement {
  const { layer, scene, edit } = props;
  const { name, target, accessibleName = name } = PER_LAYER_WORDING[layer];
  const editLayer: EditReadability | undefined =
    edit && ((patch) => edit((s) => applyPerLayerOverlayReadabilityToScene(s, layer, patch)));
  const row = (label: string, ariaLabel: string, title: string) => ({
    label,
    ariaLabel,
    valueAriaLabel: `${ariaLabel} value`,
    title,
  });
  return (
    <>
      <VeilAndLiftRows
        presentation={perLayerOverlayReadabilityFromScene(scene, layer)}
        edit={editLayer}
        veil={row(
          `${name} night emphasis`,
          `${accessibleName} night emphasis`,
          `Applies to ${target} only, on top of the values above. 1 is the default.`,
        )}
        lift={row(
          `${name} contrast`,
          `${accessibleName} contrast`,
          `Applies to ${target} only, on top of the values above. 1 is the default.`,
        )}
      />
      <ConfigButtonRow
        label={`${name}`}
        title={`Return the two values above to their defaults.`}
        text={`Reset ${name.toLowerCase()}`}
        onClick={editLayer && (() => editLayer(DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION))}
      />
    </>
  );
}

export function AdvancedTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  return (
    <>
      <VeilAndLiftRows
        presentation={scene.overlayReadability.presentation}
        edit={edit && ((patch) => edit((s) => applyOverlayReadabilityToScene(s, patch)))}
        veil={{
          label: "Night emphasis",
          ariaLabel: "Overlay night emphasis",
          valueAriaLabel: "Overlay night emphasis value",
          title:
            "How much overlays strengthen on the night side. 1 is the default.",
        }}
        lift={{
          label: "Overlay contrast",
          ariaLabel: "Overlay contrast",
          valueAriaLabel: "Overlay contrast value",
          title:
            "How strongly overlays thicken and brighten to stand out from the map. 1 is the default.",
        }}
      />
      {SCENE_OVERLAY_READABILITY_PER_LAYER_PILOT_KEYS.map((layer) => (
        <PerLayerRows key={layer} layer={layer} scene={scene} edit={edit} />
      ))}
      <ConfigButtonRow
        label="All overlays"
        title="Return every value on this page to its default."
        text="Reset all overlays"
        onClick={
          edit &&
          (() =>
            edit((s) => ({
              ...s,
              overlayReadability: {
                presentation: { ...DEFAULT_SCENE_OVERLAY_READABILITY_PRESENTATION },
              },
            })))
        }
      />
    </>
  );
}
