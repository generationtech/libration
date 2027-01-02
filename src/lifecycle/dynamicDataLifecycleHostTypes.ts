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

/**
 * App shell seam contracts (P10-6 + DLC-1/DLC-2/DLC-3 consumer hooks).
 * Host owns store/manager/resolver/acquisition/materializers; TimeContext carries a
 * read-only attachment for product-time resolve + sync prepared views.
 * @see docs/specs/scene/dynamic-data-lifecycle-plan.md
 */

import type { ColorMapKind } from "../core/colorMaps";
import type { StormRuns } from "../core/stormRuns";
import type { FlowKind } from "../core/flow";
import type { StormRecord } from "../core/stormRecord";
import type { TropicalStormsView } from "./tropicalStormArchive";
import type { SatelliteGroupId } from "../core/satellitesPresentation";
import type { SatelliteOrbits } from "./satelliteArchive";
import type { AirPressureView, FlowView } from "./weatherArchive";
import type { AirPlace } from "../core/airQuality";
import type { AirQualityView } from "./airQualityArchive";
import type { LightningView } from "./lightningArchive";
import type { WildfiresView } from "./wildfireArchive";
import type { ArchiveStatus, FollowedTime } from "./productTimeArchive";
import type {
  DynamicAcquisitionController,
  DynamicAcquisitionTimerHooks,
} from "./dynamicAcquisitionTypes";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type {
  DynamicEquirectMaterializer,
  PreparedEquirectRasterView,
} from "./dynamicEquirectMaterializer";
import type {
  DynamicCloudOpacityMaterializer,
  PreparedCloudOpacityView,
} from "./dynamicCloudOpacityMaterializer";
import type {
  DynamicPointFeaturesMaterializer,
  PreparedPointFeaturesView,
} from "./dynamicPointFeaturesMaterializer";
import type {
  DynamicScalarGridMaterializer,
  PreparedScalarGridView,
} from "./dynamicScalarGridMaterializer";
import type {
  DynamicTracksMaterializer,
  PreparedTracksView,
} from "./dynamicTracksMaterializer";
import type {
  DynamicDataLifecycleManager,
  DynamicSourceLifecycleSnapshot,
} from "./dynamicLifecycleTypes";
import type { DynamicSnapshotResolver } from "./dynamicSnapshotResolver";
import type { DynamicSnapshotStore } from "./dynamicSnapshotStoreTypes";
import type {
  DynamicSnapshotResolveResult,
  DynamicSourceId,
} from "./dynamicSnapshotTypes";

/**
 * Read-only view the shell attaches on TimeContext each tick.
 * Layers may resolve / select prepared views by product time; must not acquire / fetch / put.
 */
export type DynamicDataLifecycleAttachment = Readonly<{
  /** Canonical product UTC for this frame (matches TimeContext.now). */
  productInstantMs: number;
  /**
   * Scrub-safe resolve against the versioned store for {@link productInstantMs}.
   * Never triggers acquisition adapters or store writes.
   */
  resolveSnapshot(
    sourceId: DynamicSourceId,
  ): Promise<DynamicSnapshotResolveResult>;
  /** Sync per-source lifecycle state (freshness bridge for chrome / layers). */
  getLifecycleState(
    sourceId: DynamicSourceId,
  ): DynamicSourceLifecycleSnapshot;
  /**
   * Sync prepared equirect raster for Model B layers (DLC-1).
   * Returns null when no materialized version is available — never fetches.
   */
  getPreparedEquirectRaster(
    sourceId: DynamicSourceId,
  ): PreparedEquirectRasterView | null;
  /**
   * Sync prepared cloud opacity field for Model A illumination (DLC-4).
   * Returns null when no materialized version is available — never fetches.
   */
  getPreparedCloudOpacity(
    sourceId: DynamicSourceId,
  ): PreparedCloudOpacityView | null;
  /**
   * Sync prepared point features for Model B layers (DLC-2).
   * Returns null when no materialized version is available — never fetches.
   */
  getPreparedPointFeatures(
    sourceId: DynamicSourceId,
  ): PreparedPointFeaturesView | null;
  /**
   * Sync prepared tracks for Model B layers (DLC-3).
   * Returns null when no materialized version is available — never fetches.
   */
  getPreparedTracks(sourceId: DynamicSourceId): PreparedTracksView | null;
  /** The grid nearest this instant, or null when there is none. Never fetches. */
  getPreparedScalarGrid(sourceId: DynamicSourceId): PreparedScalarGridView | null;
  /** The tropical storms known at this instant, and the paths that forecasts give them. Never fetch. */
  getPreparedStorms?(): TropicalStormsView | null;
  getPreparedStormRuns?(): StormRuns | null;
  /** The lines of air pressure, the highs, and the lows at this instant. Never fetches. */
  getPreparedAirPressure?(): AirPressureView | null;
  /** The wind near the ground, or that of the jet stream, at this instant. Never fetches. */
  getPreparedFlow?(kind: FlowKind): FlowView | null;
  /** The fires satellites saw around this instant. Never fetches. */
  getPreparedWildfires?(): WildfiresView | null;
  /** The lightning of the half hour before this instant. Never fetches. */
  getPreparedLightning?(): LightningView | null;
  /** The air at pins, then at cities, around this instant, as far as it is known. Never fetches. */
  getPreparedAirQuality?(): readonly AirQualityView[];
  /** The orbits of a group of satellites, as measured around now. Never fetches. */
  getPreparedSatellites?(group: SatelliteGroupId): SatelliteOrbits | null;
  /** How a source's archive stands at this instant; null while a live feed is in use. */
  getArchiveStatus?(sourceId: DynamicSourceId): ArchiveStatus | null;
}>;

/**
 * Process-local lifecycle bundle for the app shell.
 * Acquisition runs only through {@link acquisition} (outside rAF / RenderPlan).
 */
export interface DynamicDataLifecycleHost {
  readonly store: DynamicSnapshotStore;
  readonly lifecycle: DynamicDataLifecycleManager;
  readonly resolver: DynamicSnapshotResolver;
  readonly acquisition: DynamicAcquisitionController;
  readonly materializer: DynamicEquirectMaterializer;
  readonly cloudOpacityMaterializer: DynamicCloudOpacityMaterializer;
  readonly pointFeaturesMaterializer: DynamicPointFeaturesMaterializer;
  readonly tracksMaterializer: DynamicTracksMaterializer;
  readonly scalarGridMaterializer: DynamicScalarGridMaterializer;

  /**
   * Build a TimeContext-attachable view bound to `productInstantMs`.
   * Safe to call every frame; allocate is cheap (closures over the host).
   */
  attachForProductInstant(
    productInstantMs: number,
    options?: DynamicDataLifecycleAttachOptions,
  ): DynamicDataLifecycleAttachment;

  /**
   * Clouds v1: register live GIBS Band13 adapter (no production fixture
   * fallback) + start periodic refresh. Overlay-only; illumination
   * participation does not arm this consumer.
   * Idempotent. Safe to call from config/effect paths — never from rAF paint.
   */
  ensureGlobalCloudsIrConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void;

  /** Stop periodic refresh for the DLC-1 clouds/IR source (keeps cache). */
  stopGlobalCloudsIrConsumer(): void;

  /**
   * DLC-2 / DLU-3: register live USGS HTTP adapter (no production fixture
   * fallback) + start periodic refresh for earthquakes.
   * Idempotent. Safe to call from config/effect paths — never from rAF paint.
   */
  ensureEarthquakesConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void;

  /** Stop periodic refresh for the earthquakes source (keeps cache). */
  stopEarthquakesConsumer(): void;

  /**
   * DLC-3 / DLU-4: register live ISS TLE adapter (CelesTrak then Where the ISS
   * at; no production fixture fallback) + start periodic refresh.
   * Idempotent. Safe to call from config/effect paths — never from rAF paint.
   */
  ensureOrbitalTracksConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void;

  /** Stop periodic refresh for the ISS orbital tracks source (keeps cache). */
  stopOrbitalTracksConsumer(): void;

  /** Fetches the aurora forecast at once and from time to time. Idempotent; never from a frame. */
  ensureAuroraConsumer(): void;

  /** Stops fetching the aurora forecast, and keeps what there is. */
  stopAuroraConsumer(): void;

  /** The pins whose air is asked for. What is known of others is dropped. */
  setAirQualityPins(pins: readonly AirPlace[]): void;

  /**
   * Follows the shown time through the archives of these sources, and stops the others.
   * An empty list stops them all. Idempotent; from config and effect paths, never from a frame.
   */
  followArchives(sourceIds: readonly DynamicSourceId[], readTime: () => FollowedTime): void;

  /**
   * True after {@link dispose}. `ensure*` is a no-op on a disposed host;
   * the shell must replace it via `reviveDisposedDynamicLifecycleHost`.
   */
  isDisposed(): boolean;

  /** Stop periodic acquisition timers and revoke prepared object URLs. */
  dispose(): void;
}

export type DynamicDataLifecycleAttachOptions = Readonly<{
  /**
   * Wall-clock UTC for current-only feed validity. When omitted, prepared
   * views are not suppressed (tests that do not exercise live-time policy).
   */
  wallClockUtcMs?: number;
}>;

/**
 * Config-derived arming flags for the live consumers.
 * `cloudParticipationOn` is retained for load compatibility and is ignored:
 * Clouds v1 does not arm acquisition from illumination participation.
 */
export type DynamicLifecycleConsumerFlags = Readonly<{
  cloudsIrOverlay: boolean;
  cloudParticipationOn: boolean;
  earthquakes: boolean;
  /** Beyond a day, earlier earthquakes are read as well, now and at past times. */
  earthquakesMaxAgeMs?: number;
  orbitalTracks: boolean;
  aurora?: boolean;
  precipitation?: boolean;
  trueColorClouds?: boolean;
  /** Those that are shown. */
  colorMapKinds?: readonly ColorMapKind[];
  airTemperature?: boolean;
  airPressure?: boolean;
  /** Those that are shown. */
  flowKinds?: readonly FlowKind[];
  volcanoes?: boolean;
  floods?: boolean;
  tropicalStorms?: boolean;
  /** Their possible paths. */
  stormRuns?: boolean;
  wildfires?: boolean;
  lightning?: boolean;
  airQuality?: boolean;
  /** Where else than at great cities. */
  airQualityPins?: readonly AirPlace[];
  /** Those that are shown. */
  satelliteGroups?: readonly SatelliteGroupId[];
  /**
   * When false, current-only consumers are not periodically acquired even if
   * the matching SceneConfig enable flag is on. Defaults to true when omitted.
   */
  productTimeLiveEnough?: boolean;
  /**
   * Reads the shown time. When given, sources with an archive follow it while product time is
   * not live-enough, and rain, snow, the sea, fire danger, drought, the weather, volcanoes, floods, storms, fires, lightning, air quality, and satellites always.
   * Without it nothing is loaded from an archive.
   */
  followedTime?: () => FollowedTime;
}>;

export type DynamicDataLifecycleHostDeps = Readonly<{
  /** Defaults to an in-memory store when omitted. */
  store?: DynamicSnapshotStore;
  lifecycle?: DynamicDataLifecycleManager;
  materializer?: DynamicEquirectMaterializer;
  cloudOpacityMaterializer?: DynamicCloudOpacityMaterializer;
  pointFeaturesMaterializer?: DynamicPointFeaturesMaterializer;
  tracksMaterializer?: DynamicTracksMaterializer;
  /**
   * Injectable fetch for DLU-5 global clouds/IR live acquisition (tests).
   * Production omits this and uses global `fetch`.
   */
  cloudsIrLiveFetchFn?: LiveHttpFetchFn;
  /**
   * Injectable fetch for DLU-3 earthquakes live acquisition (tests).
   * Production omits this and uses global `fetch`.
   */
  earthquakesLiveFetchFn?: LiveHttpFetchFn;
  /**
   * Injectable fetch for DLU-4 ISS orbital live acquisition (tests).
   * Production omits this and uses global `fetch`.
   */
  orbitalTracksLiveFetchFn?: LiveHttpFetchFn;
  /** Likewise for the aurora forecast. */
  auroraLiveFetchFn?: LiveHttpFetchFn;
  /** Likewise for rain and snow. */
  precipitationFetchFn?: LiveHttpFetchFn;
  /** Likewise for the clouds in true colors. */
  trueColorCloudsFetchFn?: LiveHttpFetchFn;
  /** Likewise for the sea in color, fire danger, and drought. */
  colorMapFetchFn?: LiveHttpFetchFn;
  /** Likewise for the forecasts of the weather. */
  weatherFetchFn?: LiveHttpFetchFn;
  /** Likewise for volcanoes. */
  volcanoesFetchFn?: LiveHttpFetchFn;
  /** Likewise for floods. */
  floodsFetchFn?: LiveHttpFetchFn;
  /** Likewise for tropical storms and their forecasts. */
  stormsFetchFn?: LiveHttpFetchFn;
  /** Likewise for wildfires. */
  wildfiresFetchFn?: LiveHttpFetchFn;
  /** Likewise for lightning. */
  lightningFetchFn?: LiveHttpFetchFn;
  /** Likewise for air quality. */
  airQualityFetchFn?: LiveHttpFetchFn;
  /** The cities whose air is asked for, from the bundled map. Without it there are none. */
  loadAirQualityCities?: () => Promise<readonly AirPlace[]>;
  /** Reads the bundled record of past storms. Without it there are none before the live source begins. */
  loadStormRecord?: () => Promise<StormRecord>;
  /**
   * DEV-only Clouds sector-footprint tint. Production omits this.
   */
  tintCloudsComposite?: (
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
}> &
  DynamicAcquisitionTimerHooks;
