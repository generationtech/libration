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

import type { StormRuns } from "../core/stormRuns";
import type { TropicalStormsView } from "../lifecycle/tropicalStormArchive";
import type { SatelliteGroupId } from "../core/satellitesPresentation";
import type { SatelliteOrbits } from "../lifecycle/satelliteArchive";
import type { AirPressureView, FlowView } from "../lifecycle/weatherArchive";
import type { AirQualityView } from "../lifecycle/airQualityArchive";
import type { LightningView } from "../lifecycle/lightningArchive";
import type { WildfiresView } from "../lifecycle/wildfireArchive";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import type { AircraftSnapshot } from "../core/liveAircraft";
import type { WatchedFlight } from "../core/watchedFlight";
import type { FlowKind } from "../core/flow";
import type { DynamicDataLifecycleAttachment } from "../lifecycle/dynamicDataLifecycleHostTypes";
import type { PreparedEquirectRasterView } from "../lifecycle/dynamicEquirectMaterializer";
import type { PreparedPointFeaturesView } from "../lifecycle/dynamicPointFeaturesMaterializer";
import type { PreparedScalarGridView } from "../lifecycle/dynamicScalarGridMaterializer";
import type { PreparedTracksView } from "../lifecycle/dynamicTracksMaterializer";
import type { RenderPlan } from "../renderer/renderPlan/renderPlanTypes";
import { RESOLVED_RENDER_PLAN_KIND } from "../renderer/renderPlan/resolvedRenderPlanPayload";
import type { RenderableLayerState } from "../renderer/types";

/**
 * Process-local visual-scenario session for the current page load.
 * Set once at DEV startup; never persisted. Production never applies a session.
 */
export type VisualScenarioRuntime =
  | { readonly kind: "inactive" }
  | { readonly kind: "unknown"; readonly requestedId: string }
  | {
      readonly kind: "applied";
      readonly id: string;
      readonly startIsoUtc: string;
      readonly config: LibrationConfigV2;
      /** Where the map starts, written as in the address. The whole Earth when absent. */
      readonly mapView?: string;
    };

export const INACTIVE_VISUAL_SCENARIO_RUNTIME: VisualScenarioRuntime = {
  kind: "inactive",
};

export type DevCloudsSectorDebugTintFn = (
  base: Uint8Array,
  layers: readonly {
    readonly sectorId: string;
    readonly width: number;
    readonly height: number;
    readonly rgba: Uint8Array;
    readonly coverageMask?: Uint8Array;
    readonly qualityWeight?: Uint8Array;
    readonly observationTimeMs?: number;
  }[],
  paintOrder: readonly string[],
  productUtcMs?: number,
) => Uint8Array;

const VISUAL_SCENARIO_EXTRA_OVERLAY_ID = "dev.visualScenario.extraOverlay";
const SUBLUNAR_MARKER_LAYER_ID = "layer.points.sublunar";

export type VisualScenarioExtraOverlayBuilder = (input: {
  readonly utcMs: number;
  readonly viewportWidthPx: number;
  readonly viewportHeightPx: number;
}) => RenderPlan;

export type VisualScenarioStorms = {
  readonly storms: TropicalStormsView;
  readonly runs: StormRuns;
};

let runtime: VisualScenarioRuntime = INACTIVE_VISUAL_SCENARIO_RUNTIME;
let extraOverlayBuilder: VisualScenarioExtraOverlayBuilder | null = null;
let preparedTracksOverride: PreparedTracksView | null = null;
let preparedPointFeaturesOverride: PreparedPointFeaturesView | null = null;
let preparedEquirectOverrides: readonly PreparedEquirectRasterView[] = [];
let preparedScalarGridOverride: PreparedScalarGridView | null = null;
let storms: VisualScenarioStorms | null = null;
let airPressure: AirPressureView | null = null;
let flow: ((kind: FlowKind) => FlowView) | null = null;
let wildfires: WildfiresView | null = null;
let airQuality: AirQualityView | null = null;
let lightning: LightningView | null = null;
let satellites: ((group: SatelliteGroupId) => SatelliteOrbits) | null = null;
let watchedFlight: WatchedFlight | null = null;
let aircraft: AircraftSnapshot | null = null;
let cloudsSectorDebugTint: DevCloudsSectorDebugTintFn | null = null;

export function getVisualScenarioRuntime(): VisualScenarioRuntime {
  return runtime;
}

export function setVisualScenarioRuntime(next: VisualScenarioRuntime): void {
  runtime = next;
}

export function setVisualScenarioExtraOverlayBuilder(
  builder: VisualScenarioExtraOverlayBuilder | null,
): void {
  extraOverlayBuilder = builder;
}

export function setVisualScenarioPreparedTracks(
  view: PreparedTracksView | null,
): void {
  preparedTracksOverride = view;
}

export function setVisualScenarioPreparedPointFeatures(
  view: PreparedPointFeaturesView | null,
): void {
  preparedPointFeaturesOverride = view;
}

export function setVisualScenarioPreparedEquirects(
  views: readonly PreparedEquirectRasterView[],
): void {
  preparedEquirectOverrides = views;
}

export function setVisualScenarioPreparedScalarGrid(view: PreparedScalarGridView | null): void {
  preparedScalarGridOverride = view;
}

export function setVisualScenarioStorms(recorded: VisualScenarioStorms | null): void {
  storms = recorded;
}

/** The recorded flight that a visual scenario starts with. */
export function getVisualScenarioWatchedFlight(): WatchedFlight | null {
  return watchedFlight;
}

export function setVisualScenarioWatchedFlight(flight: WatchedFlight | null): void {
  watchedFlight = flight;
}

/** The made-up aircraft that a visual scenario starts with. */
export function getVisualScenarioAircraft(): AircraftSnapshot | null {
  return aircraft;
}

export function setVisualScenarioAircraft(snapshot: AircraftSnapshot | null): void {
  aircraft = snapshot;
}

export function setDevCloudsSectorDebugTint(
  fn: DevCloudsSectorDebugTintFn | null,
): void {
  cloudsSectorDebugTint = fn;
}

export function getDevCloudsSectorDebugTint(): DevCloudsSectorDebugTintFn | null {
  return cloudsSectorDebugTint;
}

export function resetVisualScenarioRuntime(): void {
  runtime = INACTIVE_VISUAL_SCENARIO_RUNTIME;
  extraOverlayBuilder = null;
  preparedTracksOverride = null;
  preparedPointFeaturesOverride = null;
  preparedEquirectOverrides = [];
  preparedScalarGridOverride = null;
  watchedFlight = null;
  aircraft = null;
  cloudsSectorDebugTint = null;
}

/**
 * DEV hatch: reuse a process-local prepared ISS view when a visual scenario
 * installed one. Production never sets the override, so this is a no-op.
 */
export function attachVisualScenarioPreparedTracks(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const override = preparedTracksOverride;
  if (override === null) {
    return attachment;
  }
  return {
    ...attachment,
    getPreparedTracks(sourceId) {
      if (sourceId === override.sourceId) {
        return override;
      }
      return attachment.getPreparedTracks(sourceId);
    },
  };
}

/**
 * DEV hatch: reuse a process-local prepared earthquake view when a visual
 * scenario installed one. Production never sets the override, so this is a no-op.
 */
export function attachVisualScenarioPreparedPointFeatures(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const override = preparedPointFeaturesOverride;
  if (override === null) {
    return attachment;
  }
  return {
    ...attachment,
    getPreparedPointFeatures(sourceId) {
      if (sourceId === override.sourceId) {
        return override;
      }
      return attachment.getPreparedPointFeatures(sourceId);
    },
  };
}

/** DEV hatch: the recorded pictures of a visual scenario. Does nothing in production. */
export function attachVisualScenarioPreparedEquirect(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const overrides = preparedEquirectOverrides;
  if (overrides.length === 0) {
    return attachment;
  }
  return {
    ...attachment,
    getPreparedEquirectRaster(sourceId) {
      return (
        overrides.find((view) => view.sourceId === sourceId) ??
        attachment.getPreparedEquirectRaster(sourceId)
      );
    },
  };
}

/** DEV hatch: the recorded aurora forecast of a visual scenario. Does nothing in production. */
export function attachVisualScenarioPreparedScalarGrid(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const override = preparedScalarGridOverride;
  if (override === null) {
    return attachment;
  }
  return {
    ...attachment,
    getPreparedScalarGrid: (sourceId) =>
      sourceId === override.sourceId ? override : attachment.getPreparedScalarGrid(sourceId),
  };
}

export function setVisualScenarioSatellites(
  recorded: ((group: SatelliteGroupId) => SatelliteOrbits) | null,
): void {
  satellites = recorded;
}

/** DEV hatch: the recorded orbits of a visual scenario. Does nothing in production. */
export function attachVisualScenarioSatellites(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = satellites;
  return recorded === null ? attachment : { ...attachment, getPreparedSatellites: recorded };
}

export function setVisualScenarioAirPressure(recorded: AirPressureView | null): void {
  airPressure = recorded;
}

/** DEV hatch: the recorded air pressure of a visual scenario. Does nothing in production. */
export function attachVisualScenarioAirPressure(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = airPressure;
  return recorded === null
    ? attachment
    : { ...attachment, getPreparedAirPressure: () => recorded };
}

export function setVisualScenarioFlow(recorded: ((kind: FlowKind) => FlowView) | null): void {
  flow = recorded;
}

/** DEV hatch: the recorded wind, waves, or currents of a visual scenario. Does nothing in production. */
export function attachVisualScenarioFlow(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  return flow === null ? attachment : { ...attachment, getPreparedFlow: flow };
}

export function setVisualScenarioAirQuality(recorded: AirQualityView | null): void {
  airQuality = recorded;
}

/** DEV hatch: the recorded air quality of a visual scenario. Does nothing in production. */
export function attachVisualScenarioAirQuality(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = airQuality;
  return recorded === null
    ? attachment
    : { ...attachment, getPreparedAirQuality: () => [recorded] };
}

export function setVisualScenarioLightning(recorded: LightningView | null): void {
  lightning = recorded;
}

/** DEV hatch: the recorded lightning of a visual scenario. Does nothing in production. */
export function attachVisualScenarioLightning(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = lightning;
  return recorded === null
    ? attachment
    : { ...attachment, getPreparedLightning: () => recorded };
}

export function setVisualScenarioWildfires(recorded: WildfiresView | null): void {
  wildfires = recorded;
}

/** DEV hatch: the recorded fires of a visual scenario. Does nothing in production. */
export function attachVisualScenarioWildfires(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = wildfires;
  return recorded === null
    ? attachment
    : { ...attachment, getPreparedWildfires: () => recorded };
}

/** DEV hatch: the recorded storms of a visual scenario. Does nothing in production. */
export function attachVisualScenarioStorms(
  attachment: DynamicDataLifecycleAttachment,
): DynamicDataLifecycleAttachment {
  const recorded = storms;
  return recorded === null
    ? attachment
    : {
        ...attachment,
        getPreparedStorms: () => recorded.storms,
        getPreparedStormRuns: () => recorded.runs,
      };
}

/**
 * Optional upstream-resolved overlay for a DEV visual scenario.
 * Production never installs a builder, so this always returns null outside DEV fixtures.
 */
export function getVisualScenarioExtraOverlayLayer(input: {
  readonly utcMs: number;
  readonly viewportWidthPx: number;
  readonly viewportHeightPx: number;
  readonly layers: readonly RenderableLayerState[];
}): RenderableLayerState | null {
  if (extraOverlayBuilder === null) {
    return null;
  }
  const plan = extraOverlayBuilder({
    utcMs: input.utcMs,
    viewportWidthPx: input.viewportWidthPx,
    viewportHeightPx: input.viewportHeightPx,
  });
  if (plan.items.length === 0) {
    return null;
  }
  const moon = input.layers.find((layer) => layer.id === SUBLUNAR_MARKER_LAYER_ID);
  const zIndex = moon !== undefined ? moon.zIndex - 0.5 : 50;
  return {
    id: VISUAL_SCENARIO_EXTRA_OVERLAY_ID,
    name: "Visual scenario extra overlay",
    type: "vector",
    zIndex,
    visible: true,
    opacity: 1,
    data: {
      kind: RESOLVED_RENDER_PLAN_KIND,
      plan,
    },
  };
}
