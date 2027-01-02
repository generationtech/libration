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
 * App shell seam host (P10-6 + DLC-1…DLC-4 + DLU-3…DLU-7 consumer wiring).
 * Wires store + lifecycle manager + product-time resolver + acquisition +
 * equirect / cloud-opacity / point-features / tracks materializers.
 * Clouds v3 uses live per-sector GEO IR (GIBS GOES/Himawari + EUMET MSG FES)
 * with the EUMETView geostationary ring as coverage backstop. Production does
 * not fall back to fixture. IR→cloud-highlight materialization runs outside rAF.
 * Earthquakes use live USGS HTTP (DLU-3) with no production fixture fallback.
 * ISS orbital tracks use ordered live TLE acquisition (CelesTrak primary,
 * Where the ISS at secondary). Production does not fall back to fixture;
 * all-provider failure with no usable live TLE hides ISS.
 *
 * DLU-7 closed the live acquisition track for these four consumers.
 * TimeContext attachments are read-only.
 * @see docs/specs/scene/dynamic-data-lifecycle-plan.md
 */

import { createCelestrakFetch } from "./celestrakFetch";
import { createDynamicAcquisitionController } from "./dynamicAcquisition";
import { createDynamicDataLifecycleManager } from "./dynamicLifecycleManager";
import { createDynamicEquirectMaterializer } from "./dynamicEquirectMaterializer";
import { createDynamicCloudOpacityMaterializer } from "./dynamicCloudOpacityMaterializer";
import {
  createDynamicPointFeaturesMaterializer,
  type PreparedPointFeaturesView,
} from "./dynamicPointFeaturesMaterializer";
import { createDynamicScalarGridMaterializer } from "./dynamicScalarGridMaterializer";
import { createDynamicTracksMaterializer } from "./dynamicTracksMaterializer";
import { createDynamicSnapshotResolver } from "./dynamicSnapshotResolver";
import { createMemoryDynamicSnapshotStore } from "./memoryDynamicSnapshotStore";
import {
  GLOBAL_CLOUDS_IR_DEFAULT_REFRESH_INTERVAL_MS,
  GLOBAL_CLOUDS_IR_SOURCE_ID,
  AIR_TEMPERATURE_SOURCE_ID,
  PRECIPITATION_SOURCE_ID,
  TRUE_COLOR_CLOUDS_SOURCE_ID,
  COLOR_MAP_SOURCE_IDS,
} from "./dynamicEquirectSourceCatalog";
import {
  FLOODS_SOURCE_ID,
  USGS_EARTHQUAKES_DEFAULT_REFRESH_INTERVAL_MS,
  USGS_EARTHQUAKES_SOURCE_ID,
  VOLCANOES_SOURCE_ID,
} from "./dynamicPointFeaturesSourceCatalog";
import {
  AURORA_FORECAST_REFRESH_INTERVAL_MS,
  AURORA_FORECAST_SOURCE_ID,
} from "./dynamicScalarGridSourceCatalog";
import { createAuroraForecastAcquisitionAdapter } from "./auroraForecastAcquisition";
import {
  ISS_ORBITAL_TRACK_DEFAULT_REFRESH_INTERVAL_MS,
  ISS_ORBITAL_TRACK_SOURCE_ID,
} from "./dynamicTracksSourceCatalog";
import { ISS_TLE_FAILURE_RETRY_MS } from "./issOrbitalTrackAcquisition";
import {
  createGlobalCloudsIrLiveHttpAcquisitionAdapter,
  materializeCloudsHighlightStoreEntry,
} from "./globalCloudsIrAcquisition";
import { createEarthquakesLiveHttpAcquisitionAdapter } from "./earthquakesAcquisition";
import { createIssOrbitalTrackLiveHttpAcquisitionAdapter } from "./issOrbitalTrackAcquisition";
import type {
  DynamicDataLifecycleAttachment,
  DynamicDataLifecycleAttachOptions,
  DynamicDataLifecycleHost,
  DynamicDataLifecycleHostDeps,
  DynamicLifecycleConsumerFlags,
} from "./dynamicDataLifecycleHostTypes";
import type { DynamicSnapshotVersionId, DynamicSourceId } from "./dynamicSnapshotTypes";
import type { TimeContext } from "../layers/types";
import { isProductTimeLiveEnough } from "../core/liveProductTimePolicy";
import { isWallClockCurrentSource } from "./dynamicSourceTimePolicy";
import { earthquakeArchiveSource } from "./earthquakeArchive";
import {
  EARTHQUAKES_MONTH_SOURCE_ID,
  EARTHQUAKES_WEEK_SOURCE_ID,
  earlierEarthquakeSources,
  earlierEarthquakesSource,
  joinEarlierEarthquakes,
} from "./earthquakesEarlier";
import { cloudsArchiveSource } from "./cloudsArchive";
import { issArchiveSource } from "./issArchive";
import { precipitationArchiveSource } from "./precipitationArchive";
import { trueColorCloudsArchiveSource } from "./trueColorCloudsArchive";
import type { AirPlace } from "../core/airQuality";
import { COLOR_MAP_KINDS } from "../core/colorMaps";
import { colorMapArchiveSource } from "./colorMapArchive";
import { STORM_RUNS_SOURCE_ID, stormRunArchiveSource } from "./stormRunArchive";
import { TROPICAL_STORMS_SOURCE_ID, tropicalStormArchiveSource } from "./tropicalStormArchive";
import { SATELLITE_SOURCE_IDS, satelliteArchiveSource } from "./satelliteArchive";
import { SATELLITE_GROUP_IDS } from "../core/satellitesPresentation";
import {
  AIR_QUALITY_SOURCE_IDS,
  airQualityArchiveSource,
  type AirQualityPlaces,
} from "./airQualityArchive";
import { LIGHTNING_SOURCE_ID, lightningArchiveSource } from "./lightningArchive";
import { WILDFIRES_SOURCE_ID, wildfireArchiveSource } from "./wildfireArchive";
import { floodArchiveSource } from "./floodArchive";
import {
  AIR_PRESSURE_SOURCE_ID,
  airPressureArchiveSource,
  airTemperatureArchiveSource,
  FLOW_SOURCE_IDS,
  flowArchiveSource,
} from "./weatherArchive";
import { FLOW_KINDS } from "../core/flow";
import { volcanoArchiveSource } from "./volcanoArchive";
import {
  createProductTimeArchive,
  type ArchiveStatus,
  type FollowedTime,
  type ProductTimeArchive,
} from "./productTimeArchive";

const PIN_TYPING_MS = 2_000;
const CLOUDS_SNAPSHOT_RETENTION = 4;
/** A forecast is for most of an hour ahead, so the one for now is several fetches old. */
const AURORA_SNAPSHOT_RETENTION = 8;

/** Sources with no live feed: their archive serves the present too. */
const ALWAYS_FROM_ARCHIVE: ReadonlySet<DynamicSourceId> = new Set([
  PRECIPITATION_SOURCE_ID,
  TRUE_COLOR_CLOUDS_SOURCE_ID,
  AIR_TEMPERATURE_SOURCE_ID,
  AIR_PRESSURE_SOURCE_ID,
  ...Object.values(FLOW_SOURCE_IDS),
  ...Object.values(COLOR_MAP_SOURCE_IDS),
  VOLCANOES_SOURCE_ID,
  FLOODS_SOURCE_ID,
  TROPICAL_STORMS_SOURCE_ID,
  STORM_RUNS_SOURCE_ID,
  WILDFIRES_SOURCE_ID,
  LIGHTNING_SOURCE_ID,
  ...Object.values(AIR_QUALITY_SOURCE_IDS),
  ...Object.values(SATELLITE_SOURCE_IDS),
  EARTHQUAKES_WEEK_SOURCE_ID,
  EARTHQUAKES_MONTH_SOURCE_ID,
]);

/** The live feed holds a day of earthquakes. */
const LIVE_EARTHQUAKES_REACH_MS = 24 * 60 * 60 * 1000;
/** Clouds change slowly enough for the current ones to stand in for those of a few hours ago. */
const LIVE_CLOUDS_REACH_MS = 3 * 60 * 60 * 1000;

/**
 * Create a process-local lifecycle host for the app shell.
 * Does not start periodic refresh until consumer ensure* methods are called.
 */
export function createDynamicDataLifecycleHost(
  deps: DynamicDataLifecycleHostDeps = {},
): DynamicDataLifecycleHost {
  const store = deps.store ?? createMemoryDynamicSnapshotStore();
  const lifecycle = deps.lifecycle ?? createDynamicDataLifecycleManager();
  const resolver = createDynamicSnapshotResolver({ store, lifecycle });
  const acquisition = createDynamicAcquisitionController({
    store,
    lifecycle,
    // DLU-2: prefer stale over hard error when a prior version remains usable.
    acquireFailurePolicy: "stale-when-cached",
    nowMs: deps.nowMs,
    setIntervalFn: deps.setIntervalFn,
    clearIntervalFn: deps.clearIntervalFn,
  });
  const materializer =
    deps.materializer ??
    createDynamicEquirectMaterializer({ lifecycle });
  const cloudOpacityMaterializer =
    deps.cloudOpacityMaterializer ??
    createDynamicCloudOpacityMaterializer({ lifecycle });
  const pointFeaturesMaterializer =
    deps.pointFeaturesMaterializer ??
    createDynamicPointFeaturesMaterializer({ lifecycle });
  const tracksMaterializer =
    deps.tracksMaterializer ??
    createDynamicTracksMaterializer({ lifecycle });

  const scalarGridMaterializer = createDynamicScalarGridMaterializer();

  const orbitalTracksFetch = deps.orbitalTracksLiveFetchFn ?? createCelestrakFetch();
  const earthquakeArchive = createProductTimeArchive(
    earthquakeArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.earthquakesLiveFetchFn }),
    deps,
  );
  const earlierEarthquakes = [EARTHQUAKES_WEEK_SOURCE_ID, EARTHQUAKES_MONTH_SOURCE_ID].map(
    (sourceId) => ({
      sourceId,
      archive: createProductTimeArchive(
        earlierEarthquakesSource(sourceId, {
          nowMs: deps.nowMs,
          fetchFn: deps.earthquakesLiveFetchFn,
        }),
        deps,
      ),
    }),
  );
  let joinedEarthquakes: {
    parts: readonly PreparedPointFeaturesView["features"][];
    features: PreparedPointFeaturesView["features"];
  } | null = null;
  const issArchive = createProductTimeArchive(
    issArchiveSource({ fetchFn: orbitalTracksFetch }),
    deps,
  );
  const cloudsArchive = createProductTimeArchive(
    cloudsArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.cloudsIrLiveFetchFn }),
    deps,
  );
  const precipitationArchive = createProductTimeArchive(
    precipitationArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.precipitationFetchFn }),
    deps,
  );
  const trueColorCloudsArchive = createProductTimeArchive(
    trueColorCloudsArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.trueColorCloudsFetchFn }),
    deps,
  );
  const colorMapArchives = new Map(
    COLOR_MAP_KINDS.map((kind) => [
      COLOR_MAP_SOURCE_IDS[kind],
      createProductTimeArchive(
        colorMapArchiveSource(kind, { nowMs: deps.nowMs, fetchFn: deps.colorMapFetchFn }),
        deps,
      ),
    ]),
  );
  const airTemperatureArchive = createProductTimeArchive(
    airTemperatureArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.weatherFetchFn }),
    deps,
  );
  const airPressureArchive = createProductTimeArchive(
    airPressureArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.weatherFetchFn }),
    deps,
  );
  const flowArchives = new Map(
    FLOW_KINDS.map((kind) => [
      FLOW_SOURCE_IDS[kind],
      createProductTimeArchive(
        flowArchiveSource(kind, { nowMs: deps.nowMs, fetchFn: deps.weatherFetchFn }),
        deps,
      ),
    ]),
  );
  const volcanoArchive = createProductTimeArchive(
    volcanoArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.volcanoesFetchFn }),
    deps,
  );
  const floodArchive = createProductTimeArchive(
    floodArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.floodsFetchFn }),
    deps,
  );
  const stormArchive = createProductTimeArchive(
    tropicalStormArchiveSource({
      nowMs: deps.nowMs,
      fetchFn: deps.stormsFetchFn,
      loadRecord: deps.loadStormRecord,
    }),
    deps,
  );
  const stormRunArchive = createProductTimeArchive(
    stormRunArchiveSource({ fetchFn: deps.stormsFetchFn }),
    deps,
  );
  const wildfireArchive = createProductTimeArchive(
    wildfireArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.wildfiresFetchFn }),
    deps,
  );
  const lightningArchive = createProductTimeArchive(
    lightningArchiveSource({ nowMs: deps.nowMs, fetchFn: deps.lightningFetchFn }),
    deps,
  );
  const airQualityArchiveOf = (which: AirQualityPlaces, loadPlaces: () => Promise<readonly AirPlace[]>) =>
    createProductTimeArchive(
      airQualityArchiveSource(which, {
        loadPlaces,
        nowMs: deps.nowMs,
        fetchFn: deps.airQualityFetchFn,
        waitMs: which === "pins" ? PIN_TYPING_MS : 0,
      }),
      deps,
    );
  const cityAirArchive = airQualityArchiveOf("cities", deps.loadAirQualityCities ?? (async () => []));
  let airQualityPins: readonly AirPlace[] = [];
  let pinAirArchive = airQualityArchiveOf("pins", async () => airQualityPins);
  const satelliteArchives = new Map(
    SATELLITE_GROUP_IDS.map((group) => [
      SATELLITE_SOURCE_IDS[group],
      createProductTimeArchive(satelliteArchiveSource(group, orbitalTracksFetch), deps),
    ]),
  );
  /** Those with no live feed beside them. */
  const equirectArchives = new Map([
    ...colorMapArchives,
    [PRECIPITATION_SOURCE_ID, precipitationArchive],
    [TRUE_COLOR_CLOUDS_SOURCE_ID, trueColorCloudsArchive],
    [AIR_TEMPERATURE_SOURCE_ID, airTemperatureArchive],
  ]);
  const archives = new Map<DynamicSourceId, ProductTimeArchive<unknown>>([
    ...satelliteArchives,
    ...equirectArchives,
    [AIR_PRESSURE_SOURCE_ID, airPressureArchive],
    ...flowArchives,
    [VOLCANOES_SOURCE_ID, volcanoArchive],
    [FLOODS_SOURCE_ID, floodArchive],
    [TROPICAL_STORMS_SOURCE_ID, stormArchive],
    [STORM_RUNS_SOURCE_ID, stormRunArchive],
    [WILDFIRES_SOURCE_ID, wildfireArchive],
    [LIGHTNING_SOURCE_ID, lightningArchive],
    [AIR_QUALITY_SOURCE_IDS.cities, cityAirArchive],
    [AIR_QUALITY_SOURCE_IDS.pins, pinAirArchive],
    [USGS_EARTHQUAKES_SOURCE_ID, earthquakeArchive],
    ...earlierEarthquakes.map(({ sourceId, archive }) => [sourceId, archive] as const),
    [ISS_ORBITAL_TRACK_SOURCE_ID, issArchive],
    [GLOBAL_CLOUDS_IR_SOURCE_ID, cloudsArchive],
  ]);

  let disposed = false;
  let cloudsIrArmed = false;
  let earthquakesArmed = false;
  let orbitalTracksArmed = false;
  let auroraArmed = false;
  let unsubCloudsIr: (() => void) | undefined;
  let unsubEarthquakes: (() => void) | undefined;
  let unsubOrbitalTracks: (() => void) | undefined;
  let unsubAurora: (() => void) | undefined;
  let issFailureRetryHandle: ReturnType<typeof setTimeout> | undefined;
  const setTimeoutFn =
    deps.setTimeoutFn ??
    ((handler: () => void, timeout: number) => setTimeout(handler, timeout));
  const clearTimeoutFn =
    deps.clearTimeoutFn ??
    ((handle: ReturnType<typeof setTimeout>) => {
      clearTimeout(handle);
    });

  function clearIssFailureRetry(): void {
    if (issFailureRetryHandle === undefined) return;
    clearTimeoutFn(issFailureRetryHandle);
    issFailureRetryHandle = undefined;
  }

  function scheduleIssFailureRetry(): void {
    if (disposed || !orbitalTracksArmed) return;
    if (issFailureRetryHandle !== undefined) return;
    issFailureRetryHandle = setTimeoutFn(() => {
      issFailureRetryHandle = undefined;
      if (disposed || !orbitalTracksArmed) return;
      if (!acquisition.isPeriodicActive(ISS_ORBITAL_TRACK_SOURCE_ID)) return;
      void acquisition.refreshNow(ISS_ORBITAL_TRACK_SOURCE_ID);
    }, ISS_TLE_FAILURE_RETRY_MS) as ReturnType<typeof setTimeout>;
  }

  async function trimSnapshotRetention(
    sourceId: DynamicSourceId,
    keep: number,
    from: { drop(versionId: DynamicSnapshotVersionId): void },
  ): Promise<void> {
    const metas = await store.list(sourceId);
    if (metas.length <= keep) return;
    const drop = metas
      .slice()
      .sort((a, b) => b.validTimeMs - a.validTimeMs)
      .slice(keep);
    for (const meta of drop) {
      await store.evict(sourceId, meta.versionId);
      from.drop(meta.versionId);
    }
  }

  /**
   * After lifecycle marks ready, pull entry from the store into a sync materializer.
   * Runs outside rAF (async microtask from acquisition completion).
   */
  function wireMaterializeOnReady(
    sourceId: DynamicSourceId,
    onEntry: (entry: NonNullable<Awaited<ReturnType<typeof store.get>>>) => void,
    setUnsub: (unsub: (() => void) | undefined) => void,
  ): void {
    const unsub = lifecycle.subscribe(sourceId, (snap) => {
      if (snap.state !== "ready" || snap.latestVersionId === undefined) {
        return;
      }
      const versionId = snap.latestVersionId;
      void store.get(sourceId, versionId).then((entry) => {
        if (entry !== null) {
          onEntry(entry);
        }
      });
    });
    setUnsub(unsub);
  }

  function attachForProductInstant(
    productInstantMs: number,
    options?: DynamicDataLifecycleAttachOptions,
  ): DynamicDataLifecycleAttachment {
    const instant = Number.isFinite(productInstantMs)
      ? productInstantMs
      : Number.NaN;
    const wallClockUtcMs = options?.wallClockUtcMs;
    const allowCurrentOnly =
      wallClockUtcMs === undefined ||
      isProductTimeLiveEnough(instant, wallClockUtcMs);

    function allowPreparedView(sourceId: DynamicSourceId): boolean {
      if (allowCurrentOnly) return true;
      return !isWallClockCurrentSource(sourceId);
    }

    /** The source's archive, when this instant is to be read from it. */
    function archiveInUse(sourceId: DynamicSourceId): ProductTimeArchive<unknown> | null {
      if (allowCurrentOnly && !ALWAYS_FROM_ARCHIVE.has(sourceId)) return null;
      const archive = archives.get(sourceId);
      return archive?.isFollowing() === true ? archive : null;
    }

    function archiveStatus(sourceId: DynamicSourceId): ArchiveStatus | null {
      return archiveInUse(sourceId)?.statusAt(instant, wallClockUtcMs ?? instant) ?? null;
    }

    /** What the archive holds, or live data while it loads if that covers the instant too. */
    function fromArchive<View>(
      archive: ProductTimeArchive<View>,
      liveCovers: boolean,
      live: () => View | null,
    ): View | null {
      const wallMs = wallClockUtcMs ?? instant;
      const view = archive.viewAt(instant, wallMs);
      if (view !== null) return view;
      return liveCovers && archive.statusAt(instant, wallMs) === "loading" ? live() : null;
    }

    /** Adds the earthquakes older than a day, where they are followed and read. */
    function withEarlierEarthquakes(
      recent: PreparedPointFeaturesView | null,
    ): PreparedPointFeaturesView | null {
      if (recent === null) return null;
      const earlier = earlierEarthquakes.flatMap(({ sourceId, archive }) => {
        const view =
          archiveInUse(sourceId) === null ? null : archive.viewAt(instant, wallClockUtcMs ?? instant);
        return view === null ? [] : [view];
      });
      if (earlier.length === 0) return recent;
      const parts = [recent, ...earlier].map(({ features }) => features);
      const known = joinedEarthquakes;
      if (known?.parts.length !== parts.length || parts.some((part, i) => part !== known.parts[i])) {
        joinedEarthquakes = { parts, features: parts.reduce(joinEarlierEarthquakes) };
      }
      return { ...recent, features: joinedEarthquakes!.features };
    }

    return {
      productInstantMs: instant,
      resolveSnapshot(sourceId) {
        // Scrub-safe: resolver lists/gets only — never acquisition / put.
        return resolver.resolveSnapshot(sourceId, instant);
      },
      getLifecycleState(sourceId) {
        const status = archiveStatus(sourceId);
        if (status === null) return lifecycle.getState(sourceId);
        const state = status === "shown" ? "ready" : status === "loading" ? "loading" : "idle";
        return { sourceId, state, revision: 0 };
      },
      getArchiveStatus: archiveStatus,
      getPreparedEquirectRaster(sourceId) {
        const only = equirectArchives.get(sourceId);
        if (only !== undefined) {
          return archiveInUse(sourceId) === null
            ? null
            : only.viewAt(instant, wallClockUtcMs ?? instant);
        }
        const live = () => materializer.selectForProductInstant(sourceId, instant);
        if (sourceId === GLOBAL_CLOUDS_IR_SOURCE_ID && archiveInUse(sourceId) !== null) {
          const wallMs = wallClockUtcMs ?? instant;
          const liveCovers = instant <= wallMs && wallMs - instant <= LIVE_CLOUDS_REACH_MS;
          return fromArchive(cloudsArchive, liveCovers, live);
        }
        return allowPreparedView(sourceId) ? live() : null;
      },
      getPreparedCloudOpacity(sourceId) {
        if (!allowPreparedView(sourceId)) return null;
        return cloudOpacityMaterializer.selectForProductInstant(sourceId, instant);
      },
      getPreparedPointFeatures(sourceId) {
        if (sourceId === VOLCANOES_SOURCE_ID || sourceId === FLOODS_SOURCE_ID) {
          const only = sourceId === FLOODS_SOURCE_ID ? floodArchive : volcanoArchive;
          return archiveInUse(sourceId) === null
            ? null
            : only.viewAt(instant, wallClockUtcMs ?? instant);
        }
        const live = () => pointFeaturesMaterializer.selectForProductInstant(sourceId, instant);
        if (sourceId === USGS_EARTHQUAKES_SOURCE_ID && archiveInUse(sourceId) !== null) {
          const wallMs = wallClockUtcMs ?? instant;
          const liveCovers = instant <= wallMs && wallMs - instant <= LIVE_EARTHQUAKES_REACH_MS;
          return withEarlierEarthquakes(fromArchive(earthquakeArchive, liveCovers, live));
        }
        if (sourceId === USGS_EARTHQUAKES_SOURCE_ID) {
          return allowPreparedView(sourceId) ? withEarlierEarthquakes(live()) : null;
        }
        return allowPreparedView(sourceId) ? live() : null;
      },
      getPreparedTracks(sourceId) {
        const live = () => tracksMaterializer.selectForProductInstant(sourceId, instant);
        if (sourceId === ISS_ORBITAL_TRACK_SOURCE_ID && archiveInUse(sourceId) !== null) {
          // The age of the elements decides whether the ISS is painted, so live ones may always try.
          return fromArchive(issArchive, true, live);
        }
        return allowPreparedView(sourceId) ? live() : null;
      },
      getPreparedAirPressure() {
        return archiveInUse(AIR_PRESSURE_SOURCE_ID) === null
          ? null
          : airPressureArchive.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedFlow(kind) {
        const sourceId = FLOW_SOURCE_IDS[kind];
        return archiveInUse(sourceId) === null
          ? null
          : flowArchives.get(sourceId)!.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedWildfires() {
        return archiveInUse(WILDFIRES_SOURCE_ID) === null
          ? null
          : wildfireArchive.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedLightning() {
        return archiveInUse(LIGHTNING_SOURCE_ID) === null
          ? null
          : lightningArchive.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedAirQuality() {
        return [
          [AIR_QUALITY_SOURCE_IDS.pins, pinAirArchive] as const,
          [AIR_QUALITY_SOURCE_IDS.cities, cityAirArchive] as const,
        ].flatMap(([sourceId, archive]) =>
          archiveInUse(sourceId) === null
            ? []
            : (archive.viewAt(instant, wallClockUtcMs ?? instant) ?? []),
        );
      },
      getPreparedSatellites(group) {
        const sourceId = SATELLITE_SOURCE_IDS[group];
        return archiveInUse(sourceId) === null
          ? null
          : satelliteArchives.get(sourceId)!.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedStorms() {
        return archiveInUse(TROPICAL_STORMS_SOURCE_ID) === null
          ? null
          : stormArchive.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedStormRuns() {
        return archiveInUse(STORM_RUNS_SOURCE_ID) === null
          ? null
          : stormRunArchive.viewAt(instant, wallClockUtcMs ?? instant);
      },
      getPreparedScalarGrid(sourceId) {
        return allowPreparedView(sourceId)
          ? scalarGridMaterializer.selectForProductInstant(sourceId, instant)
          : null;
      },
    };
  }

  function ensureGlobalCloudsIrConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void {
    if (disposed) return;
    const intervalMs =
      options?.intervalMs !== undefined &&
      Number.isFinite(options.intervalMs) &&
      options.intervalMs > 0
        ? options.intervalMs
        : GLOBAL_CLOUDS_IR_DEFAULT_REFRESH_INTERVAL_MS;
    const runImmediately = options?.runImmediately !== false;

    if (!cloudsIrArmed) {
      acquisition.registerAdapter(
        createGlobalCloudsIrLiveHttpAcquisitionAdapter({
          useFixtureFallback: false,
          requireMosaicDimensions: deps.cloudsIrLiveFetchFn === undefined,
          timeoutMs: 15_000,
          // Shared host clock → durable versionId / validTimeMs (observation TIME).
          ...(deps.nowMs !== undefined ? { nowMs: deps.nowMs } : {}),
          ...(deps.cloudsIrLiveFetchFn !== undefined
            ? { fetchFn: deps.cloudsIrLiveFetchFn }
            : {}),
          ...(deps.tintCloudsComposite !== undefined
            ? { tintComposite: deps.tintCloudsComposite }
            : {}),
        }),
      );
      unsubCloudsIr?.();
      wireMaterializeOnReady(
        GLOBAL_CLOUDS_IR_SOURCE_ID,
        (entry) => {
          const highlighted = materializeCloudsHighlightStoreEntry(entry);
          if (highlighted === null) return;
          materializer.noteStoreEntry(highlighted);
          void trimSnapshotRetention(GLOBAL_CLOUDS_IR_SOURCE_ID, CLOUDS_SNAPSHOT_RETENTION, {
            drop: (id) => materializer.dropIndexedVersion(GLOBAL_CLOUDS_IR_SOURCE_ID, id),
          });
        },
        (u) => {
          unsubCloudsIr = u;
        },
      );
      cloudsIrArmed = true;
    }

    // Idempotent: do not reset the interval every frame when the shell re-arms.
    if (!acquisition.isPeriodicActive(GLOBAL_CLOUDS_IR_SOURCE_ID)) {
      acquisition.startPeriodic(GLOBAL_CLOUDS_IR_SOURCE_ID, {
        intervalMs,
        runImmediately,
      });
    }
  }

  function stopGlobalCloudsIrConsumer(): void {
    acquisition.stopPeriodic(GLOBAL_CLOUDS_IR_SOURCE_ID);
  }

  function ensureEarthquakesConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void {
    if (disposed) return;
    const intervalMs =
      options?.intervalMs !== undefined &&
      Number.isFinite(options.intervalMs) &&
      options.intervalMs > 0
        ? options.intervalMs
        : USGS_EARTHQUAKES_DEFAULT_REFRESH_INTERVAL_MS;
    const runImmediately = options?.runImmediately !== false;

    if (!earthquakesArmed) {
      acquisition.registerAdapter(
        createEarthquakesLiveHttpAcquisitionAdapter({
          useFixtureFallback: false,
          ...(deps.nowMs !== undefined ? { nowMs: deps.nowMs } : {}),
          ...(deps.earthquakesLiveFetchFn !== undefined
            ? { fetchFn: deps.earthquakesLiveFetchFn }
            : {}),
        }),
      );
      unsubEarthquakes?.();
      wireMaterializeOnReady(
        USGS_EARTHQUAKES_SOURCE_ID,
        (entry) => pointFeaturesMaterializer.noteStoreEntry(entry),
        (u) => {
          unsubEarthquakes = u;
        },
      );
      earthquakesArmed = true;
    }

    if (!acquisition.isPeriodicActive(USGS_EARTHQUAKES_SOURCE_ID)) {
      acquisition.startPeriodic(USGS_EARTHQUAKES_SOURCE_ID, {
        intervalMs,
        runImmediately,
      });
    }
  }

  function stopEarthquakesConsumer(): void {
    acquisition.stopPeriodic(USGS_EARTHQUAKES_SOURCE_ID);
  }

  function ensureOrbitalTracksConsumer(options?: {
    intervalMs?: number;
    runImmediately?: boolean;
  }): void {
    if (disposed) return;
    const intervalMs =
      options?.intervalMs !== undefined &&
      Number.isFinite(options.intervalMs) &&
      options.intervalMs > 0
        ? options.intervalMs
        : ISS_ORBITAL_TRACK_DEFAULT_REFRESH_INTERVAL_MS;
    const runImmediately = options?.runImmediately !== false;

    if (!orbitalTracksArmed) {
      acquisition.registerAdapter(
        createIssOrbitalTrackLiveHttpAcquisitionAdapter({
          useFixtureFallback: false,
          ...(deps.nowMs !== undefined ? { nowMs: deps.nowMs } : {}),
          fetchFn: orbitalTracksFetch,
        }),
      );
      unsubOrbitalTracks?.();
      wireMaterializeOnReady(
        ISS_ORBITAL_TRACK_SOURCE_ID,
        (entry) => tracksMaterializer.noteStoreEntry(entry),
        (u) => {
          unsubOrbitalTracks = u;
        },
      );
      const unsubIssRetry = lifecycle.subscribe(
        ISS_ORBITAL_TRACK_SOURCE_ID,
        (snap) => {
          if (snap.state === "error") {
            scheduleIssFailureRetry();
          } else {
            clearIssFailureRetry();
          }
        },
      );
      const unsubMaterialize = unsubOrbitalTracks;
      unsubOrbitalTracks = () => {
        unsubMaterialize?.();
        unsubIssRetry();
        clearIssFailureRetry();
      };
      orbitalTracksArmed = true;
    }

    if (!acquisition.isPeriodicActive(ISS_ORBITAL_TRACK_SOURCE_ID)) {
      // Re-enable with a still-usable live snapshot paints from memory.
      // Do not re-download until the 2 h cadence (or a later stale/error retry).
      const snap = lifecycle.getState(ISS_ORBITAL_TRACK_SOURCE_ID);
      const skipImmediateBecauseFreshCache =
        snap.state === "ready" && snap.latestVersionId !== undefined;
      acquisition.startPeriodic(ISS_ORBITAL_TRACK_SOURCE_ID, {
        intervalMs,
        runImmediately: runImmediately && !skipImmediateBecauseFreshCache,
      });
    }
  }

  function stopOrbitalTracksConsumer(): void {
    clearIssFailureRetry();
    acquisition.stopPeriodic(ISS_ORBITAL_TRACK_SOURCE_ID);
  }

  function ensureAuroraConsumer(): void {
    if (disposed) return;
    if (!auroraArmed) {
      acquisition.registerAdapter(
        createAuroraForecastAcquisitionAdapter({
          nowMs: deps.nowMs,
          fetchFn: deps.auroraLiveFetchFn,
        }),
      );
      wireMaterializeOnReady(
        AURORA_FORECAST_SOURCE_ID,
        (entry) => {
          scalarGridMaterializer.noteStoreEntry(entry);
          void trimSnapshotRetention(AURORA_FORECAST_SOURCE_ID, AURORA_SNAPSHOT_RETENTION, {
            drop: (id) => scalarGridMaterializer.dropVersion(AURORA_FORECAST_SOURCE_ID, id),
          });
        },
        (u) => {
          unsubAurora = u;
        },
      );
      auroraArmed = true;
    }
    if (!acquisition.isPeriodicActive(AURORA_FORECAST_SOURCE_ID)) {
      acquisition.startPeriodic(AURORA_FORECAST_SOURCE_ID, {
        intervalMs: AURORA_FORECAST_REFRESH_INTERVAL_MS,
        runImmediately: true,
      });
    }
  }

  function stopAuroraConsumer(): void {
    acquisition.stopPeriodic(AURORA_FORECAST_SOURCE_ID);
  }

  function setAirQualityPins(pins: readonly AirPlace[]): void {
    if (disposed || JSON.stringify(pins) === JSON.stringify(airQualityPins)) return;
    airQualityPins = pins;
    // What is held is for the pins as they were.
    pinAirArchive.dispose();
    pinAirArchive = airQualityArchiveOf("pins", async () => pins);
    archives.set(AIR_QUALITY_SOURCE_IDS.pins, pinAirArchive);
  }

  function followArchives(
    sourceIds: readonly DynamicSourceId[],
    readTime: () => FollowedTime,
  ): void {
    if (disposed) return;
    for (const [sourceId, archive] of archives) {
      archive.follow(sourceIds.includes(sourceId) ? readTime : null);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const archive of archives.values()) archive.dispose();
    unsubCloudsIr?.();
    unsubCloudsIr = undefined;
    unsubEarthquakes?.();
    unsubEarthquakes = undefined;
    unsubOrbitalTracks?.();
    unsubOrbitalTracks = undefined;
    unsubAurora?.();
    unsubAurora = undefined;
    clearIssFailureRetry();
    acquisition.stopAll();
    materializer.revokeAll();
    cloudOpacityMaterializer.clearAll();
    pointFeaturesMaterializer.clearAll();
    tracksMaterializer.clearAll();
    scalarGridMaterializer.clearAll();
    cloudsIrArmed = false;
    earthquakesArmed = false;
    orbitalTracksArmed = false;
    auroraArmed = false;
  }

  return {
    store,
    lifecycle,
    resolver,
    acquisition,
    materializer,
    cloudOpacityMaterializer,
    pointFeaturesMaterializer,
    tracksMaterializer,
    scalarGridMaterializer,
    attachForProductInstant,
    ensureGlobalCloudsIrConsumer,
    stopGlobalCloudsIrConsumer,
    ensureEarthquakesConsumer,
    stopEarthquakesConsumer,
    ensureOrbitalTracksConsumer,
    stopOrbitalTracksConsumer,
    ensureAuroraConsumer,
    stopAuroraConsumer,
    setAirQualityPins,
    followArchives,
    isDisposed() {
      return disposed;
    },
    dispose,
  };
}

/**
 * Return `host` when it can still arm consumers; otherwise a fresh host.
 * DEV React StrictMode remounts dispose the canvas-effect host while App refs
 * survive, so the shell must replace the dead instance before re-arming.
 */
export function reviveDisposedDynamicLifecycleHost(
  host: DynamicDataLifecycleHost,
  deps: DynamicDataLifecycleHostDeps = {},
): DynamicDataLifecycleHost {
  return host.isDisposed() ? createDynamicDataLifecycleHost(deps) : host;
}

/**
 * Arm or stop the live consumers from config flags.
 * Idempotent. Safe from config/effect paths — never from rAF paint.
 */
export function armDynamicLifecycleConsumers(
  host: DynamicDataLifecycleHost,
  flags: DynamicLifecycleConsumerFlags,
): void {
  const liveEnough = flags.productTimeLiveEnough !== false;
  if (flags.cloudsIrOverlay && liveEnough) {
    host.ensureGlobalCloudsIrConsumer({ runImmediately: true });
  } else {
    host.stopGlobalCloudsIrConsumer();
  }
  if (flags.earthquakes && liveEnough) {
    host.ensureEarthquakesConsumer({ runImmediately: true });
  } else {
    host.stopEarthquakesConsumer();
  }
  if (flags.orbitalTracks && liveEnough) {
    host.ensureOrbitalTracksConsumer({ runImmediately: true });
  } else {
    host.stopOrbitalTracksConsumer();
  }
  if (flags.aurora && liveEnough) {
    host.ensureAuroraConsumer();
  } else {
    host.stopAuroraConsumer();
  }
  const { followedTime } = flags;
  if (followedTime !== undefined) {
    const airPins = (flags.airQuality && flags.airQualityPins) || [];
    host.setAirQualityPins(airPins);
    const past: DynamicSourceId[] = [
      ...(flags.cloudsIrOverlay ? [GLOBAL_CLOUDS_IR_SOURCE_ID] : []),
      ...(flags.earthquakes ? [USGS_EARTHQUAKES_SOURCE_ID] : []),
      ...(flags.orbitalTracks ? [ISS_ORBITAL_TRACK_SOURCE_ID] : []),
    ];
    host.followArchives(
      [
        ...(liveEnough ? [] : past),
        ...(flags.precipitation ? [PRECIPITATION_SOURCE_ID] : []),
        ...(flags.trueColorClouds ? [TRUE_COLOR_CLOUDS_SOURCE_ID] : []),
        ...(flags.colorMapKinds ?? []).map((kind) => COLOR_MAP_SOURCE_IDS[kind]),
        ...(flags.airTemperature ? [AIR_TEMPERATURE_SOURCE_ID] : []),
        ...(flags.airPressure ? [AIR_PRESSURE_SOURCE_ID] : []),
        ...(flags.flowKinds ?? []).map((kind) => FLOW_SOURCE_IDS[kind]),
        ...(flags.volcanoes ? [VOLCANOES_SOURCE_ID] : []),
        ...(flags.floods ? [FLOODS_SOURCE_ID] : []),
        ...(flags.tropicalStorms ? [TROPICAL_STORMS_SOURCE_ID] : []),
        ...(flags.stormRuns ? [STORM_RUNS_SOURCE_ID] : []),
        ...(flags.wildfires ? [WILDFIRES_SOURCE_ID] : []),
        ...(flags.lightning ? [LIGHTNING_SOURCE_ID] : []),
        ...(flags.airQuality ? [AIR_QUALITY_SOURCE_IDS.cities] : []),
        ...(airPins.length > 0 ? [AIR_QUALITY_SOURCE_IDS.pins] : []),
        ...(flags.satelliteGroups ?? []).map((group) => SATELLITE_SOURCE_IDS[group]),
        ...(flags.earthquakes ? earlierEarthquakeSources(flags.earthquakesMaxAgeMs ?? 0) : []),
      ],
      followedTime,
    );
  }
}

/**
 * Reuses `dynamicDataLifecycle` on the time object when the shell attached one
 * for this tick; otherwise returns `undefined` (no silent acquisition).
 */
export function getDynamicDataLifecycleAttachment(
  time: Pick<TimeContext, "dynamicDataLifecycle">,
): DynamicDataLifecycleAttachment | undefined {
  return time.dynamicDataLifecycle;
}
