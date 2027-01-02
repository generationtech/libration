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

/** Draws one frame: resolves the instant, the scene, and the chrome, then renders them. */

import type { MutableRefObject } from "react";
import type { AppConfig } from "../config/appConfig";
import { paletteHex } from "../config/visualPalette";
import { getEquirectBaseMapCatalogEntry } from "../config/baseMapAssetResolve";
import { resolveEffectiveBaseMapPresentation } from "../config/baseMapPresentation";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import {
  earthquakePresentationFromScene,
  eclipseInfoPresentationFromScene,
  isSceneLayerEnabled,
  lunarEclipsePresentationFromScene,
  satellitesPresentationFromScene,
  milkyWayPresentationFromScene,
  referenceCityEclipsePresentationFromScene,
  solarEclipsePresentationFromScene,
  type SceneConfig,
} from "../config/v2/sceneConfig";
import type { ColorMapGrid } from "../core/colorMaps";
import { collectProductEventNotices } from "../core/collectProductEventNotices";
import { displayTimeModeFromTopBandTimeMode } from "../core/displayTimeMode";
import { resolveReferenceFrameCivilTimeZone } from "../core/displayTimeReference";
import { buildEclipseEventInformation } from "../core/eclipse/eclipseEventInformation";
import { resolveEclipseFrame } from "../core/eclipse/eclipseEventService";
import { resolveReferenceCityEclipseCircumstances } from "../core/eclipse/referenceCityEclipseCircumstances";
import { forecastHorizonMsFromDays } from "../core/eclipse/solarEclipseAppearance";
import type { EclipseFrame } from "../core/eclipse/solarEclipseTypes";
import { FrameProfiler } from "../core/frameProfiler";
import { computeOverlayReadabilityFrameFromTimeMs } from "../core/overlayReadabilityFrame";
import { isLiveAircraftPayload } from "../layers/liveAircraftPayload";
import { isTropicalStormsPayload } from "../layers/tropicalStormsPayload";
import { type DrawnSatellite, isSatellitesPayload, type SatellitesPayload } from "../layers/satellitesPayload";
import {
  describeSatellite,
  HUBBLE_CATALOGUE_NUMBER,
  type SatelliteText,
  shipsAt,
  TIANGONG_CATALOGUE_NUMBER,
} from "../core/satellites";
import { isEquirectangularRasterPayload } from "../layers/rasterPayload";
import { isFloodsPayload } from "../layers/floodsPayload";
import { isAirQualityPayload } from "../layers/airQualityPayload";
import { airQualityText } from "../core/airQuality";
import { isAirPressurePayload } from "../layers/airPressurePayload";
import { isDayLengthPayload } from "../layers/dayLengthPayload";
import { isLocatorGridPayload } from "../layers/locatorGridPayload";
import { isTidalPullPayload } from "../layers/tidalPullPayload";
import { isFlowPayload, type FlowPayload } from "../layers/flowPayload";
import { isWildfiresPayload } from "../layers/wildfiresPayload";
import { shownFires, type Fire } from "../core/wildfires";
import { isVolcanoesPayload } from "../layers/volcanoesPayload";
import { describeEruptingVolcano, describeVolcano, type Volcano } from "../core/volcanoList";
import { wrappedLongitudeDeltaDeg } from "../core/longitudeContinuity";
import { aircraftNear, aircraftPlaceAt, type LiveAircraft } from "../core/liveAircraft";
import { describeFormingStorm } from "../core/stormRuns";
import { describeStorm, stormNear, type StormText } from "../core/tropicalStorms";
import {
  CLICK_WITHIN_PX,
  describeMapPoint,
  type MapPoint,
  scenePointOfMapPoint,
  type MapPointText,
  type VolcanoThere,
} from "../core/mapPoint";
import { resolveReferenceCityObserverLocation } from "../core/referenceCityObserver";
import { createTimeContext } from "../core/time";
import {
  resolveTrackableMapObject,
  trackableMapObjectAuthoritativeStateAt,
} from "../core/trackableMapObject";
import { REFERENCE_CITIES } from "../data/referenceCities";
import {
  attachVisualScenarioPreparedEquirect,
  attachVisualScenarioPreparedPointFeatures,
  attachVisualScenarioStorms,
  attachVisualScenarioSatellites,
  attachVisualScenarioAirPressure,
  attachVisualScenarioFlow,
  attachVisualScenarioAirQuality,
  attachVisualScenarioLightning,
  attachVisualScenarioWildfires,
  attachVisualScenarioPreparedScalarGrid,
  attachVisualScenarioPreparedTracks,
  getVisualScenarioExtraOverlayLayer,
} from "../dev/visualScenarioRuntime";
import type { EarthMaps, MapPlace } from "../core/earthMap";
import type { TimeZoneMap } from "../core/timeZoneMap";
import type { LayerRegistry } from "../layers/LayerRegistry";
import { runtimeIdForDynamicPointFeaturesSceneLayer } from "../layers/dynamicPointFeaturesOverlayLayer";
import { isDynamicPointFeaturesPayload } from "../layers/dynamicPointFeaturesPayload";
import type { CardText } from "../core/cardText";
import { describeEarthquake } from "../core/earthquakeDetails";
import { describeFlood } from "../core/floods";
import { airPressureText } from "../core/airPressure";
import { windText } from "../core/wind";
import { dayLengthText } from "../core/dayLength";
import { locator } from "../core/locatorGrid";
import { subsolarPoint } from "../core/subsolarPoint";
import { tidalPullText } from "../core/tidalPull";
import { seaCurrentText, wavesText } from "../core/seaState";
import { airTemperatureText } from "../core/airTemperature";
import { fieldValueAt, type NumberField } from "../core/numberField";
import { nearestWithin, type LonLat } from "../core/greatCircle";
import { airReadingAt } from "../renderer/renderPlan/airQualityPlan";
import { earthquakeNear } from "../core/earthquakeMarkerHover";
import { applyEarthquakePointerHoverToPayload } from "../layers/earthquakeHoverAnnotation";
import type { TimeContext } from "../layers/types";
import {
  ISS_ORBITAL_TRACK_SOURCE_ID,
  resolveAuthoritativeIssCanonicalPosition,
  type DynamicDataLifecycleHost,
} from "../lifecycle";
import type { CanvasRenderBackend } from "../renderer/canvasRenderBackend";
import { buildRenderableLayerStates } from "../renderer/layerInputAdapter";
import { sceneLayerViewportRectPx } from "../renderer/sceneViewportLayout";
import { collectTrackableMapObjectHitTargets } from "../renderer/trackableMapObjectHitTargets";
import {
  collectTrackableTargetCatalog,
  trackableAuthoritativeMapsFromCatalog,
  trackableTargetAvailabilityFromCatalog,
  trackingTargetUiCatalogKey,
  type TrackableTargetCatalog,
} from "../renderer/trackableTargetCatalog";
import type { RenderableLayerState, SceneLayerViewportPx } from "../renderer/types";
import { createLayerRegistryFromConfig } from "./bootstrap";
import {
  NO_LIVE_DATA_STATUS,
  resolveLiveDataStatus,
  sameLiveDataStatus,
  type LiveDataStatus,
} from "./liveDataStatus";
import type { AircraftWatch } from "./aircraftWatch";
import type { FlightWatch } from "./flightWatch";
import type { MapView } from "./mapView";
import {
  advanceProductClock,
  createProductClock,
  type EventPlaybackState,
  type ProductClock,
  type ProductClockFrame,
} from "./productClock";
import {
  buildDisplayChromeState,
  buildSceneRenderInput,
  createViewportFromCanvas,
  lowerLeftReadoutTopPx,
  renderDisplayChrome,
} from "./renderBridge";
import { commitWorkingV2Update, deriveAppConfigFromV2 } from "./workingV2Commit";

/** Runtime state a frame reads and advances. It outlives any one canvas. */
export type AppSession = {
  /** What is shown. */
  workingV2Ref: MutableRefObject<LibrationConfigV2>;
  /** The user's own settings while a setup is shown over them, or else null (ADR 0071). */
  ownV2Ref: MutableRefObject<LibrationConfigV2 | null>;
  derivedAppConfigRef: MutableRefObject<AppConfig>;
  registryRef: MutableRefObject<LayerRegistry>;
  lifecycleHostRef: MutableRefObject<DynamicDataLifecycleHost>;
  clock: ProductClock;
  view: MapView;
  /** The clock for movement at a real time, as in {@link TimeContext.motionMs}. */
  motionClock: (realNowMs: number) => number | null;
  /** Null until a layer has needed it and it has loaded. */
  timeZoneMap: TimeZoneMap | null;
  earthMaps: EarthMaps;
  /** Likewise. */
  volcanoes: readonly Volcano[] | null;
  flightWatch: FlightWatch;
  aircraftWatch: AircraftWatch;
  /** The aircraft that was under the last click, which the readout then goes along with. */
  clickedAircraft: { readonly place: MapPoint; readonly aircraft: string | null } | null;
  /** Likewise the satellite, by its number in the catalogue. */
  clickedSatellite: { readonly place: MapPoint; readonly satellite: string | null } | null;
  profiler: FrameProfiler;
  /** The latest values given to the listener, so it hears only about changes. */
  reported: {
    status: LiveDataStatus;
    targetCatalogKey: string;
    issTrackable: boolean;
    mapTopPx: number;
    readoutTopPx: number;
  };
};

export function createAppSession(options: {
  workingV2: LibrationConfigV2;
  lifecycleHost: DynamicDataLifecycleHost;
  view: MapView;
  flightWatch: FlightWatch;
  aircraftWatch: AircraftWatch;
  motionClock: AppSession["motionClock"];
  /** Starts the clock stopped at a Demo instant instead of live. */
  pausedDemo?: { startIsoUtc: string; speedMultiplier: number };
}): AppSession {
  const config = deriveAppConfigFromV2(options.workingV2);
  return {
    workingV2Ref: { current: options.workingV2 },
    ownV2Ref: { current: null },
    derivedAppConfigRef: { current: config },
    registryRef: { current: createLayerRegistryFromConfig(config) },
    lifecycleHostRef: { current: options.lifecycleHost },
    clock: createProductClock(Date.now(), options.pausedDemo, options.workingV2.data),
    view: options.view,
    motionClock: options.motionClock,
    timeZoneMap: null,
    earthMaps: {},
    volcanoes: null,
    flightWatch: options.flightWatch,
    aircraftWatch: options.aircraftWatch,
    clickedAircraft: null,
    clickedSatellite: null,
    profiler: new FrameProfiler(),
    reported: {
      status: NO_LIVE_DATA_STATUS,
      targetCatalogKey: "",
      issTrackable: false,
      mapTopPx: 0,
      readoutTopPx: 0,
    },
  };
}

/** In fractions of the size of the canvas. */
type CanvasPoint = { readonly x: number; readonly y: number };

/** What the React shell needs to hear from a frame. */
export type AppFrameListener = {
  onConfigCommitted: () => void;
  onEventPlayback: (state: EventPlaybackState) => void;
  onDemoPaused: (paused: boolean) => void;
  onLiveEnough: (liveEnough: boolean) => void;
  /** Every frame. */
  onProductInstant: (utcMs: number) => void;
  onLiveDataStatus: (status: LiveDataStatus) => void;
  onIssTrackable: (trackable: boolean) => void;
  onTargetCatalog: (catalog: TrackableTargetCatalog) => void;
  /** Where the map starts below the top band, in page pixels. */
  onMapTop: (px: number) => void;
  /** Top edge of the clock and the lines stacked on it, in page pixels; the page's bottom edge when hidden. */
  onReadoutTop: (px: number) => void;
  /**
   * Every frame. The clicked place as text, or null when there is none, and where it is on the
   * canvas in fractions of its size, or null when it is out of view.
   */
  onClickedPlace: (text: MapPointText | null, at: CanvasPoint | null) => void;
  /** Every frame, where the places of the notices are, in their order and likewise. */
  onNoticePlaces: (at: readonly (CanvasPoint | null)[]) => void;
};

export function renderAppFrame(
  session: AppSession,
  listener: AppFrameListener,
  canvas: HTMLCanvasElement,
  backend: CanvasRenderBackend,
  frameNumber: number,
): void {
  const { view, profiler } = session;
  const clockFrame = profiler.measure("clock", () => advanceSessionClock(session, listener));
  const config = session.derivedAppConfigRef.current;
  const { scene } = config;
  const eclipseFrame = profiler.measure("eclipse frame", () =>
    resolveSceneEclipseFrame(scene, clockFrame.nowMs),
  );
  const time = profiler.measure("time context", () =>
    buildFrameTime(scene, clockFrame, eclipseFrame, session),
  );
  const status = resolveLiveDataStatus(time, scene, clockFrame.liveEnough);
  if (!sameLiveDataStatus(status, session.reported.status)) {
    session.reported.status = status;
    listener.onLiveDataStatus(status);
  }

  const viewport = createViewportFromCanvas(canvas);
  const registry = session.registryRef.current;
  const layers = profiler.measure("layer states", () => {
    registry.update(time);
    return buildRenderableLayerStates(registry, time);
  });
  followTrackedObject(session, listener, layers, time);

  const frame = { frameNumber, now: time.now, deltaMs: time.deltaMs };
  const chromeState = profiler.measure("chrome layout", () =>
    buildDisplayChromeState({
      time,
      viewport,
      frame,
      displayTime: config.displayTime,
      geography: config.geography,
      displayChromeLayout: config.displayChromeLayout,
      eventNoticeTexts: resolveEventNoticeTexts(config, eclipseFrame, time.now),
    }),
  );
  const sceneRect = sceneLayerViewportRectPx(viewport, chromeState.topBand.height);
  // The page is not laid out at the presentation scale, only the canvas is.
  const pagePxPerLayoutPx = canvas.clientHeight / viewport.height;
  // Panels start below the zone letters, which the slim band draws over the map.
  const lettersPx = chromeState.slimTopBand?.letterDepthPx ?? 0;
  const mapTopPx = (sceneRect.y + lettersPx) * pagePxPerLayoutPx;
  if (mapTopPx !== session.reported.mapTopPx) {
    session.reported.mapTopPx = mapTopPx;
    listener.onMapTop(mapTopPx);
  }
  const readoutTopPx = Math.round(lowerLeftReadoutTopPx(chromeState) * pagePxPerLayoutPx);
  if (readoutTopPx !== session.reported.readoutTopPx) {
    session.reported.readoutTopPx = readoutTopPx;
    listener.onReadoutTop(readoutTopPx);
  }
  view.layout = {
    canvasCssWidth: viewport.width,
    canvasCssHeight: viewport.height,
    scene: sceneRect,
  };
  reportClickedPlace(
    session,
    listener,
    time.now,
    config.displayTime.topBandMode === "local12",
    session.earthMaps.cityLabels?.places,
    layers,
  );
  listener.onNoticePlaces(view.noticePlaces.map((place) => canvasPointOf(place, view)));
  const layersForRender = withEarthquakeHover(layers, scene, view, sceneRect);
  view.hitTargets = profiler.measure("hit targets", () =>
    collectTrackableMapObjectHitTargets({
      layers: layersForRender,
      viewportWidthPx: sceneRect.width,
      viewportHeightPx: sceneRect.height,
      camera: view.camera,
      frame: view.frame,
    }),
  );
  const input = buildSceneRenderInput({
    frame,
    viewport,
    layers: layersForRender,
    scene: { backgroundColor: paletteHex("inkDeep") },
    topChromeReservedHeightPx: chromeState.topBand.height,
    sceneCamera: view.camera,
    sceneReferenceFrame: view.frame,
  });
  if (import.meta.env.DEV) {
    const extra = getVisualScenarioExtraOverlayLayer({
      utcMs: time.now,
      viewportWidthPx: input.sceneLayerViewportPx.width,
      viewportHeightPx: input.sceneLayerViewportPx.height,
      layers: input.layers,
    });
    if (extra) {
      input.layers.push(extra);
    }
  }
  backend.render(input);
  const ctx2d = canvas.getContext("2d");
  if (ctx2d) {
    profiler.measure("chrome draw", () => renderDisplayChrome(ctx2d, chromeState, viewport));
  }
}

function advanceSessionClock(session: AppSession, listener: AppFrameListener): ProductClockFrame {
  const { clock, workingV2Ref, derivedAppConfigRef, registryRef, ownV2Ref } = session;
  const wasLiveEnough = clock.liveEnough;
  const frame = advanceProductClock(clock, Date.now(), {
    v2: () => workingV2Ref.current,
    data: () => derivedAppConfigRef.current.data,
    startDemoAt: (isoUtc) => {
      const startDemo = (draft: LibrationConfigV2): void => {
        draft.data.mode = "demo";
        draft.data.demoTime.enabled = true;
        draft.data.demoTime.startIsoUtc = isoUtc;
      };
      commitWorkingV2Update(workingV2Ref, derivedAppConfigRef, registryRef, startDemo, ownV2Ref);
      listener.onConfigCommitted();
    },
    onEventPlayback: listener.onEventPlayback,
  });
  if (frame.demoPaused !== undefined) {
    listener.onDemoPaused(frame.demoPaused);
  }
  if (frame.liveEnough !== wasLiveEnough) {
    listener.onLiveEnough(frame.liveEnough);
  }
  listener.onProductInstant(frame.nowMs);
  return frame;
}

function resolveSceneEclipseFrame(scene: SceneConfig, nowMs: number): EclipseFrame {
  return resolveEclipseFrame(nowMs, {
    horizonMs: isSceneLayerEnabled(scene, "solarEclipse")
      ? forecastHorizonMsFromDays(solarEclipsePresentationFromScene(scene).forecastHorizonDays)
      : 0,
    lunarHorizonMs: isSceneLayerEnabled(scene, "lunarEclipse")
      ? forecastHorizonMsFromDays(lunarEclipsePresentationFromScene(scene).forecastHorizonDays)
      : 0,
  });
}

function buildFrameTime(
  scene: SceneConfig,
  { realNowMs, nowMs, deltaMs, simulated }: ProductClockFrame,
  eclipseFrame: EclipseFrame,
  session: AppSession,
): TimeContext {
  const { lifecycleHostRef, timeZoneMap, earthMaps, volcanoes, flightWatch, aircraftWatch } = session;
  // It is found among what was drawn, and so is known from the next frame on.
  const clickedSatellite =
    session.clickedSatellite?.place === session.view.clickedPlace
      ? session.clickedSatellite?.satellite
      : null;
  const { flight } = flightWatch.getState();
  const { snapshot } = aircraftWatch.getState();
  const emissive = scene.illumination.emissiveNightLights;
  const baseMap = getEquirectBaseMapCatalogEntry(scene.baseMap.id);
  const { brightness, contrast, gamma, saturation } = resolveEffectiveBaseMapPresentation(
    baseMap,
    scene.baseMap,
  );
  return createTimeContext(nowMs, deltaMs, simulated, {
    overlayReadabilityFrame: computeOverlayReadabilityFrameFromTimeMs(
      nowMs,
      {
        mode: emissive.mode,
        presentationIntensity: emissive.presentation.intensity,
        presentationDriverExponent: emissive.presentation.driverExponent,
      },
      {
        presentation: { brightness, contrast, gamma, saturation },
        catalogHint: baseMap.capabilities,
      },
      scene.overlayReadability.presentation,
    ),
    eclipseFrame,
    motionMs: session.motionClock(realNowMs),
    ...(timeZoneMap ? { timeZoneMap } : {}),
    earthMaps,
    ...(volcanoes ? { volcanoes } : {}),
    ...(flight ? { watchedFlight: flight } : {}),
    ...(snapshot ? { aircraftSnapshot: snapshot } : {}),
    ...(clickedSatellite ? { clickedSatellite } : {}),
    dynamicDataLifecycle: attachVisualScenarioAirQuality(
      attachVisualScenarioLightning(
        attachVisualScenarioSatellites(
          attachVisualScenarioWildfires(
            attachVisualScenarioFlow(
              attachVisualScenarioAirPressure(
                attachVisualScenarioStorms(
                  attachVisualScenarioPreparedEquirect(
                    attachVisualScenarioPreparedPointFeatures(
                      attachVisualScenarioPreparedTracks(
                        attachVisualScenarioPreparedScalarGrid(
                          lifecycleHostRef.current.attachForProductInstant(nowMs, {
                            wallClockUtcMs: realNowMs,
                          }),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  });
}

/** Updates what can be tracked, then moves the view to the tracked object. */
function followTrackedObject(
  session: AppSession,
  listener: AppFrameListener,
  layers: readonly RenderableLayerState[],
  time: TimeContext,
): void {
  const { view, reported } = session;
  const data = time.dynamicDataLifecycle;
  const issPosition = resolveAuthoritativeIssCanonicalPosition({
    preparedTracks: data?.getPreparedTracks(ISS_ORBITAL_TRACK_SOURCE_ID) ?? null,
    lifecycleState: data?.getLifecycleState(ISS_ORBITAL_TRACK_SOURCE_ID).state ?? "idle",
    productUtcMs: time.now,
  });
  const { scene } = session.derivedAppConfigRef.current;
  // An alert may have its orbit read while it is not on the map.
  const issExpected = isSceneLayerEnabled(scene, "orbitalTracks");
  const issTrackable = issExpected && issPosition !== null;
  if (issTrackable !== reported.issTrackable) {
    reported.issTrackable = issTrackable;
    listener.onIssTrackable(issTrackable);
  }
  const catalog = collectTrackableTargetCatalog(layers);
  const catalogKey = trackingTargetUiCatalogKey(catalog);
  if (catalogKey !== reported.targetCatalogKey) {
    reported.targetCatalogKey = catalogKey;
    listener.onTargetCatalog(catalog);
  }
  view.setAvailability(
    trackableTargetAvailabilityFromCatalog(catalog, issTrackable),
    {
      ...trackableTargetAvailabilityFromCatalog(catalog, issTrackable || issExpected),
      satellites: followableSatellites(scene),
    },
    !session.clock.liveEnough,
  );
  const { target } = view.selection;
  view.follow(
    target &&
      resolveTrackableMapObject(
        target,
        trackableMapObjectAuthoritativeStateAt(
          time.now,
          issPosition,
          trackableAuthoritativeMapsFromCatalog(catalog),
        ),
      ),
  );
}

/** Those that can be followed once their orbits are loaded. */
function followableSatellites(scene: SceneConfig): ReadonlySet<string> {
  if (!isSceneLayerEnabled(scene, "satellites")) return new Set();
  const { tiangong, hubble } = satellitesPresentationFromScene(scene).groups;
  return new Set([
    ...(tiangong.shown ? [TIANGONG_CATALOGUE_NUMBER] : []),
    ...(hubble.shown ? [HUBBLE_CATALOGUE_NUMBER] : []),
  ]);
}

/** An aircraft's mark reaches further than a click, by so many times. */
const AIRCRAFT_REACH = 3;

/** The aircraft that was clicked, for as long as it is on the map. */
function clickedAircraftAt(
  session: AppSession,
  place: MapPoint,
  layers: readonly RenderableLayerState[],
  nowMs: number,
): LiveAircraft | null {
  const drawn = layers.flatMap(({ data }) => (isLiveAircraftPayload(data) ? data.aircraft : []));
  let clicked = session.clickedAircraft;
  if (clicked?.place !== place) {
    const near = aircraftNear(drawn, place, nowMs, place.withinDeg * AIRCRAFT_REACH);
    clicked = { place, aircraft: near && near.aircraft };
    session.clickedAircraft = clicked;
  }
  const { aircraft } = clicked;
  return aircraft === null ? null : (drawn.find((one) => one.aircraft === aircraft) ?? null);
}

/** Likewise the mark of a satellite, by the size that it has. */
const MAIN_SATELLITE_REACH = 5;
const SATELLITE_REACH = 3;

/** The satellite that was clicked, for as long as it is on the map. */
function clickedSatelliteAt(
  session: AppSession,
  place: MapPoint,
  layers: readonly RenderableLayerState[],
): { readonly drawn: DrawnSatellite; readonly among: SatellitesPayload } | null {
  const among = layers.map(({ data }) => data).find(isSatellitesPayload);
  if (among === undefined) return null;
  let clicked = session.clickedSatellite;
  if (clicked?.place !== place) {
    let satellite: string | null = null;
    let nearest = 1;
    for (const one of among.satellites) {
      const reachDeg = place.withinDeg * (one.isMain ? MAIN_SATELLITE_REACH : SATELLITE_REACH);
      const away =
        Math.hypot(
          wrappedLongitudeDeltaDeg(place.lonDeg, one.place.lonDeg),
          one.place.latDeg - place.latDeg,
        ) / reachDeg;
      if (away <= nearest) {
        nearest = away;
        satellite = one.satellite.id;
      }
    }
    clicked = { place, satellite };
    session.clickedSatellite = clicked;
  }
  const { satellite: id } = clicked;
  const drawn = id !== null && among.satellites.find(({ satellite }) => satellite.id === id);
  return drawn ? { drawn, among } : null;
}

/** Null when the place is out of view. */
function canvasPointOf(place: LonLat, { layout, camera, frame }: MapView): CanvasPoint | null {
  if (layout === null) return null;
  const { scene, canvasCssWidth, canvasCssHeight } = layout;
  const at = scenePointOfMapPoint(place, {
    widthPx: scene.width,
    heightPx: scene.height,
    camera,
    frame,
  });
  return at && { x: (scene.x + at.x) / canvasCssWidth, y: (scene.y + at.y) / canvasCssHeight };
}

function reportClickedPlace(
  session: AppSession,
  listener: AppFrameListener,
  nowMs: number,
  hour12: boolean,
  places: readonly MapPlace[] | undefined,
  layers: readonly RenderableLayerState[],
): void {
  const { clickedPlace: clicked, timeZones, layout } = session.view;
  if (clicked === null || layout === null) {
    listener.onClickedPlace(null, null);
    return;
  }
  const aircraft = clickedAircraftAt(session, clicked, layers, nowMs);
  const satellite = aircraft ? null : clickedSatelliteAt(session, clicked, layers);
  const over = aircraft ? aircraftPlaceAt(aircraft, nowMs) : satellite?.drawn.place;
  const clickedPlace = over ? { ...clicked, lonDeg: over.lonDeg, latDeg: over.latDeg } : clicked;
  listener.onClickedPlace(
    describeMapPoint(
      clickedPlace,
      nowMs,
      hour12,
      timeZones,
      places,
      drawnVolcanoAt(layers, clickedPlace, session.volcanoes ?? []),
      aircraft,
      drawnStormAt(layers, clickedPlace),
      drawnFireAt(layers, clickedPlace),
      drawnEarthquakeAt(layers, clickedPlace, nowMs, layout.scene.width),
      satellite && satelliteTextOf(satellite.drawn, satellite.among, nowMs),
      drawnColorMapGrids(layers),
      drawnFloodAt(layers, clickedPlace, nowMs),
      [
        ...drawnWeatherAt(layers, clickedPlace, layout.scene.width),
        ...drawnComputedAt(layers, clickedPlace, nowMs),
      ],
    ),
    canvasPointOf(clickedPlace, session.view),
  );
}

function satelliteTextOf(
  { satellite, place }: DrawnSatellite,
  { nearStations }: SatellitesPayload,
  nowMs: number,
): SatelliteText {
  const ships =
    satellite.id === TIANGONG_CATALOGUE_NUMBER ? shipsAt(place, nearStations, nowMs) : [];
  return describeSatellite(satellite, place, nowMs, ships);
}

function drawnColorMapGrids(layers: readonly RenderableLayerState[]): ColorMapGrid[] {
  return layers.flatMap(({ data }) =>
    isEquirectangularRasterPayload(data) && data.colorMapGrid ? [data.colorMapGrid] : [],
  );
}

function flowText({ kind, flow, gust, waves }: FlowPayload, { lonDeg, latDeg }: MapPoint): string | null {
  switch (kind) {
    case "wind":
    case "jetStream":
      return windText(kind, flow, gust, lonDeg, latDeg);
    case "waves":
      return waves ? wavesText(waves, flow, lonDeg, latDeg) : null;
    case "seaCurrents":
      return seaCurrentText(flow, lonDeg, latDeg);
  }
}

/** What the drawn layers of the weather say about the place, a line for each. */
function drawnWeatherAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
  sceneWidthPx: number,
): string[] {
  const at = (field: NumberField) => fieldValueAt(field, place.lonDeg, place.latDeg);
  return layers.flatMap(({ data }) => {
    if (isAirQualityPayload(data)) {
      const degreesPerPixel = place.withinDeg / CLICK_WITHIN_PX;
      const reading = airReadingAt(data, place, degreesPerPixel, sceneWidthPx);
      return reading ? [airQualityText(reading, data.presentation.scale)] : [];
    }
    if (isAirPressurePayload(data)) return [airPressureText(at(data.field))];
    if (isFlowPayload(data)) {
      const text = flowText(data, place);
      return text === null ? [] : [text];
    }
    return isEquirectangularRasterPayload(data) && data.airTemperature
      ? [airTemperatureText(at(data.airTemperature))]
      : [];
  });
}

/** What the drawn layers that are computed from the time alone say about the place, a line for each. */
function drawnComputedAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
  nowMs: number,
): string[] {
  return layers.flatMap(({ data }) => {
    if (isDayLengthPayload(data)) return [dayLengthText(place.latDeg, subsolarPoint(nowMs).latDeg)];
    if (isTidalPullPayload(data)) return [tidalPullText(nowMs, place)];
    return isLocatorGridPayload(data) ? [`Locator ${locator(place)}`] : [];
  });
}

/** The mark of a storm reaches further than a click, by so many times. */
const STORM_REACH = 5;

function drawnStormAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
): StormText | null {
  const withinDeg = place.withinDeg * STORM_REACH;
  for (const { data } of layers) {
    if (!isTropicalStormsPayload(data)) continue;
    const drawn = stormNear(data.storms, place, withinDeg);
    if (drawn) return describeStorm(drawn.storm, drawn.at);
    const forming = stormNear(
      data.forming.map((storm) => ({ storm, at: storm })),
      place,
      withinDeg,
    );
    if (forming) return describeFormingStorm(forming.storm);
  }
  return null;
}

function drawnEarthquakeAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
  nowMs: number,
  sceneWidthPx: number,
): CardText | null {
  const earthquakesId = runtimeIdForDynamicPointFeaturesSceneLayer("earthquakes");
  for (const { id, data } of layers) {
    if (id !== earthquakesId || !isDynamicPointFeaturesPayload(data)) continue;
    const degreesPerPixel = place.withinDeg / CLICK_WITHIN_PX;
    const quake = earthquakeNear(data.features, place, degreesPerPixel, sceneWidthPx);
    return quake && describeEarthquake(quake, nowMs);
  }
  return null;
}

/** Likewise the mark of a strong fire. */
const FIRE_REACH = 2;

function drawnFireAt(layers: readonly RenderableLayerState[], place: MapPoint): Fire | null {
  for (const { data } of layers) {
    if (!isWildfiresPayload(data)) continue;
    const { sightings, untilMs, presentation } = data;
    const fires = shownFires(
      sightings,
      untilMs,
      presentation.strongOnly,
      CLICK_WITHIN_PX / place.withinDeg,
    );
    return nearestWithin(fires, place, place.withinDeg * FIRE_REACH);
  }
  return null;
}

/** Likewise the mark of a flood. */
const FLOOD_REACH = 3;

function drawnFloodAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
  nowMs: number,
): CardText | null {
  for (const { data } of layers) {
    if (!isFloodsPayload(data)) continue;
    const flood = nearestWithin(data.floods, place, place.withinDeg * FLOOD_REACH);
    return flood && describeFlood(flood, nowMs);
  }
  return null;
}

/** The cone of an erupting volcano covers the small marks within so many times the reach of a click. */
const ERUPTING_REACH = 2;
/** Beside it, the nearest mark of either kind counts. */
const VOLCANO_REACH = 3;

function drawnVolcanoAt(
  layers: readonly RenderableLayerState[],
  place: MapPoint,
  volcanoes: readonly Volcano[],
): VolcanoThere | null {
  for (const { data } of layers) {
    if (!isVolcanoesPayload(data)) continue;
    const { eruptions, resting } = data;
    const found =
      nearestWithin(eruptions, place, place.withinDeg * ERUPTING_REACH) ??
      nearestWithin([...eruptions, ...resting], place, place.withinDeg * VOLCANO_REACH);
    if (found === null) return null;
    const text =
      "startMs" in found ? describeEruptingVolcano(found, volcanoes) : describeVolcano(found);
    return { ...found, text };
  }
  return null;
}

function resolveEventNoticeTexts(
  { scene, displayTime, displayChromeLayout }: AppConfig,
  frame: EclipseFrame,
  productUtcMs: number,
): string[] {
  const cityPresentation = referenceCityEclipsePresentationFromScene(scene);
  const observer = resolveReferenceCityObserverLocation(displayTime);
  const eclipse = {
    frame,
    solarEnabled: isSceneLayerEnabled(scene, "solarEclipse"),
    lunarEnabled: isSceneLayerEnabled(scene, "lunarEclipse"),
    solar: solarEclipsePresentationFromScene(scene),
    lunar: lunarEclipsePresentationFromScene(scene),
    circumstances:
      cityPresentation.detailsEnabled || cityPresentation.chromeStatusEnabled
        ? resolveReferenceCityEclipseCircumstances(frame, observer)
        : null,
    cityName:
      observer === null
        ? ""
        : (REFERENCE_CITIES.find((c) => c.id === observer.cityId)?.name ?? observer.cityId),
  };
  const notices = collectProductEventNotices({
    eclipseInput: eclipse,
    chromeStatusEnabled: cityPresentation.chromeStatusEnabled,
    eclipseUnsupported: buildEclipseEventInformation({
      ...eclipse,
      info: eclipseInfoPresentationFromScene(scene),
    }).unsupported,
    timeZone: resolveReferenceFrameCivilTimeZone(displayTime),
    displayTimeMode: displayTimeModeFromTopBandTimeMode(displayTime.topBandMode),
    milkyWayPresentation: milkyWayPresentationFromScene(scene),
    milkyWayObserver: observer,
    astronomicalEventsEnabled: displayChromeLayout.eventNoticesVisible !== false,
    productUtcMs,
  });
  return [
    ...notices.visible.map((n) => n.text),
    ...(notices.overflowText ? [notices.overflowText] : []),
  ];
}

function withEarthquakeHover(
  layers: readonly RenderableLayerState[],
  scene: SceneConfig,
  view: MapView,
  sceneRect: SceneLayerViewportPx,
): RenderableLayerState[] {
  const earthquakesId = runtimeIdForDynamicPointFeaturesSceneLayer("earthquakes");
  const showLabelOnHover =
    isSceneLayerEnabled(scene, "earthquakes") &&
    earthquakePresentationFromScene(scene).showLabelOnHover;
  return layers.map((layer) => {
    if (layer.id !== earthquakesId || !isDynamicPointFeaturesPayload(layer.data)) {
      return layer;
    }
    const data = applyEarthquakePointerHoverToPayload(layer.data, {
      pointerSceneCss: view.pointer,
      viewportWidthPx: sceneRect.width,
      viewportHeightPx: sceneRect.height,
      showLabelOnHover,
      camera: view.camera,
      sceneReferenceFrame: view.frame,
    });
    return data === layer.data ? layer : { ...layer, data };
  });
}
