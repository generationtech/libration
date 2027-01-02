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
import { clockSpeed, endNavigation, isClockPaused, seekClock } from "./app/timeNavigation";
import { airQualityPins, loadAirQualityCities } from "./app/airQualityPlaces";
import { loadEarthMap } from "./app/earthMapData";
import { loadStormRecord } from "./app/stormRecordData";
import { loadTimeZoneGrid, loadTimeZoneMap } from "./app/timeZoneData";
import { loadVolcanoList } from "./app/volcanoListData";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import { createAppSession, type AppFrameListener } from "./app/appFrame";
import { startCanvasSession } from "./app/canvasSession";
import {
  createConfigHistory,
  recordConfigChange,
  redoConfigChange,
  undoConfigChange,
  clearConfigHistory,
} from "./app/configHistory";
import { followPresentationScale } from "./app/documentScale";
import { AircraftWatch } from "./app/aircraftWatch";
import { FlightWatch } from "./app/flightWatch";
import { NO_LIVE_DATA_STATUS } from "./app/liveDataStatus";
import { keepMapView } from "./app/keepMapView";
import { MapView } from "./app/mapView";
import {
  DEFAULT_MAP_VIEW_STATE,
  parseMapViewState,
  resolveStartupMapView,
} from "./app/mapViewState";
import { useEventPlayback } from "./app/useEventPlayback";
import { useIdle } from "./app/useIdle";
import type { AlertNotice } from "./app/alertWatch";
import { useAlerts } from "./app/useAlerts";
import { useSetupTurns } from "./app/useSetupTurns";
import { useUserPresets } from "./app/useUserPresets";
import { isFirstVisit, rememberWelcome } from "./app/welcomeState";
import { commitWorkingV2Update } from "./app/workingV2Commit";
import { ConfigShell } from "./components/config/ConfigShell";
import type { ConfigTabId } from "./components/config/configTabs";
import { SETTINGS_SEARCH_DOM_ID } from "./components/config/SettingsSearch";
import { ALLOW_PHASE3_MUTATIONS } from "./components/config/phase3Flags";
import { EventPanel } from "./components/events/EventPanel";
import { aircraftStatusText } from "./components/flights/aircraftStatusText";
import { flightClock } from "./components/flights/flightClock";
import { FlightPanel } from "./components/flights/FlightPanel";
import { Welcome } from "./components/welcome/Welcome";
import { SkyPanel } from "./components/sky/SkyPanel";
import { EclipseInfoPanel } from "./components/eclipse/EclipseInfoPanel";
import { AlertMarks, AlertNotices, placeAlertMarks } from "./components/alerts/AlertNotices";
import { MapPointReadout, placeMapPointReadout } from "./components/mapPoint/MapPointReadout";
import { PerformanceOverlay } from "./components/performance/PerformanceOverlay";
import { Timeline } from "./components/timeline/Timeline";
import { calendarMonthUtc1To12FromUnixMs } from "./config/baseMapMonthResolve";
import { deviceHabits, suitDevice } from "./config/startingPlace";
import { factoryAppConfig, appConfigToV2, type LibrationConfigV2 } from "./config/v2/librationConfig";
import { addPinAt } from "./config/v2/pins";
import {
  applyLayerEnablementToScene,
  earthquakePresentationFromScene,
  satellitesPresentationFromScene,
  isSceneLayerEnabled,
} from "./config/v2/sceneConfig";
import { showSkyEventOnMap } from "./config/v2/skyEventLayers";
import {
  getLocalStorageIfAvailable,
  resolveStartupWorkingV2,
} from "./config/v2/workingV2Persistence";
import { resolveReferenceFrameCivilTimeZone } from "./core/displayTimeReference";
import type { AlertKind } from "./core/alerts";
import { EARTH_MAP_IDS, type MapPlace } from "./core/earthMap";
import { shownSatelliteGroups } from "./core/satellitesPresentation";
import { FLOW_KINDS } from "./core/flow";
import { COLOR_MAP_KINDS } from "./core/colorMaps";
import { earthquakeMaxAgeMs } from "./core/earthquakePresentation";
import { skyEventPlayback } from "./core/skyEvents/skyEvents";
import { flightTrackableMapObjectId } from "./core/trackableMapObject";
import { isSameMapPointText, type MapPointText } from "./core/mapPoint";
import type { FlightQuery } from "./core/flightNumber";
import { isIdentitySceneCamera } from "./core/sceneCamera";
import {
  isTrackingModeActive,
  parseTrackingModeSelectValue,
  setTrackingMode,
  setTrackingTarget,
  trackingTargetSelectModel,
  trackingTargetSelectValue,
  tryParseTrackingTargetSelectValue,
} from "./core/trackingSelection";
import {
  getDevCloudsSectorDebugTint,
  getVisualScenarioRuntime,
  getVisualScenarioAircraft,
  getVisualScenarioWatchedFlight,
  INACTIVE_VISUAL_SCENARIO_RUNTIME,
} from "./dev/visualScenarioRuntime";
import {
  armDynamicLifecycleConsumers,
  createDynamicDataLifecycleHost,
  reviveDisposedDynamicLifecycleHost,
} from "./lifecycle";
import { createRelayClient } from "./relay/relayClient";
import {
  trackableTargetAvailabilityFromCatalog,
  type TrackableTargetCatalog,
} from "./renderer/trackableTargetCatalog";
import "./App.css";

const CONFIG_PANEL_DOM_ID = "libration-config-shell";

/** How long the controls stay after the last input, so an unattended screen shows only the scene. */
const CONTROLS_IDLE_MS = 12_000;
/** Longer than the controls, since the welcome is there to be read. */
const WELCOME_IDLE_MS = 90_000;

/**
 * The same for the first host and for the one that takes its place when React StrictMode mounts twice.
 * The tint is for DEV, for `?cloudsSectorDebug=`, and is installed before `createRoot`.
 */
function lifecycleHostDeps(): NonNullable<Parameters<typeof createDynamicDataLifecycleHost>[0]> {
  const tint = import.meta.env.DEV ? getDevCloudsSectorDebugTint() : null;
  return { loadStormRecord, loadAirQualityCities, ...(tint ? { tintCloudsComposite: tint } : {}) };
}

function isTextEntryElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  // Letters mean nothing to these, so the shortcuts keep working after one is clicked.
  if (target instanceof HTMLInputElement && ["checkbox", "radio", "range"].includes(target.type)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']"),
  );
}

/** Whether Ctrl+Z belongs to the field in use, which then takes back typing rather than a setting. */
function hasItsOwnUndo(target: EventTarget | null): boolean {
  return isTextEntryElement(target) && !(target instanceof HTMLSelectElement);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const LAYER_OF_ALERT = {
  earthquakes: "earthquakes",
  eruptions: "volcanoes",
  storms: "tropicalStorms",
  aurora: "aurora",
  iss: "orbitalTracks",
} as const satisfies Record<AlertKind, Parameters<typeof isSceneLayerEnabled>[1]>;

const NO_TARGETS: TrackableTargetCatalog = { cities: [], planets: [], milkyWayPoints: [], flights: [], satellites: [] };

export default function App() {
  const scenarioRuntime = import.meta.env.DEV
    ? getVisualScenarioRuntime()
    : INACTIVE_VISUAL_SCENARIO_RUNTIME;
  const scenario = scenarioRuntime.kind === "applied" ? scenarioRuntime : null;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [startView] = useState(() =>
    scenario
      ? (parseMapViewState(window.location.search) ??
        parseMapViewState(scenario.mapView ?? "") ??
        DEFAULT_MAP_VIEW_STATE)
      : resolveStartupMapView(window.location.search, getLocalStorageIfAvailable()),
  );
  const [trackingSelection, setTrackingSelection] = useState(startView.selection);
  // A view framed around an object starts at the default until that object has a position.
  const [cameraIsAtDefault, setCameraIsAtDefault] = useState(
    startView.selection.target !== null || isIdentitySceneCamera(startView.camera),
  );
  const [session] = useState(() =>
    createAppSession({
      workingV2: resolveStartupWorkingV2(scenario ? null : getLocalStorageIfAvailable(), () =>
        scenario
          ? scenario.config
          : suitDevice(appConfigToV2(factoryAppConfig()), deviceHabits(), Date.now()),
      ),
      lifecycleHost: createDynamicDataLifecycleHost(lifecycleHostDeps()),
      aircraftWatch: new AircraftWatch(
        createRelayClient(),
        scenario ? getVisualScenarioAircraft() : null,
      ),
      flightWatch: new FlightWatch(
        createRelayClient(),
        scenario ? getVisualScenarioWatchedFlight() : null,
      ),
      view: new MapView(
        { onSelection: setTrackingSelection, onCameraAtDefault: setCameraIsAtDefault },
        startView,
        () => !reducedMotion.matches,
      ),
      // A scenario must look the same every time.
      motionClock: scenario ? () => 0 : (realNowMs) => (reducedMotion.matches ? null : realNowMs),
      ...(scenario
        ? {
            pausedDemo: {
              startIsoUtc: scenario.startIsoUtc,
              speedMultiplier: scenario.config.data.demoTime.speedMultiplier,
            },
          }
        : {}),
    }),
  );
  const { workingV2Ref, derivedAppConfigRef, ownV2Ref, registryRef, lifecycleHostRef, clock, view, flightWatch, aircraftWatch } =
    session;

  const [configViewTick, bumpConfigView] = useReducer((n: number) => n + 1, 0);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [firstConfigTab, setFirstConfigTab] = useState<ConfigTabId | undefined>(undefined);
  const isConfigOpenRef = useRef(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  /** One at a time: they share a place on the screen. */
  const [sidePanel, setSidePanel] = useState<"events" | "flights" | null>(null);
  const isEventsOpen = sidePanel === "events";
  const isFlightsOpen = sidePanel === "flights";
  const togglePanel = useCallback(
    (panel: "events" | "flights") => setSidePanel((open) => (open === panel ? null : panel)),
    [],
  );
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(
    () => scenario === null && isFirstVisit(getLocalStorageIfAvailable()),
  );
  const [isPerformanceShown, setIsPerformanceShown] = useState(false);
  const [configPanelInstantMs, setConfigPanelInstantMs] = useState(() => Date.now());
  const [eclipsePanelInstantMs, setEclipsePanelInstantMs] = useState(() =>
    scenario ? Date.parse(scenario.startIsoUtc) : Date.now(),
  );
  const lastEclipsePanelPushRef = useRef(0);
  const [liveEnough, setLiveEnough] = useState(clock.liveEnough);
  const [demoPaused, setDemoPaused] = useState(scenario !== null);
  const [liveDataStatus, setLiveDataStatus] = useState(NO_LIVE_DATA_STATUS);
  const [issTrackable, setIssTrackable] = useState(false);
  const [targetCatalog, setTargetCatalog] = useState(NO_TARGETS);
  const [mapTopPx, setMapTopPx] = useState(0);
  const [readoutTopPx, setReadoutTopPx] = useState(0);
  const [clickedPlace, setClickedPlace] = useState<MapPointText | null>(null);
  const clickedPlaceRef = useRef<HTMLDivElement | null>(null);
  const isPlaceClicked = clickedPlace !== null;
  useEffect(() => {
    if (isPlaceClicked) {
      void loadEarthMap(session, "cityLabels");
    }
    if (isPlaceClicked && view.timeZones === null) {
      loadTimeZoneGrid().then(
        (timeZones) => {
          view.timeZones = timeZones;
        },
        (error: unknown) => console.warn("No clock time for clicked places:", error),
      );
    }
  }, [isPlaceClicked, session, view]);
  const [places, setPlaces] = useState<readonly MapPlace[]>([]);
  const flightWatchState = useSyncExternalStore(flightWatch.subscribe, flightWatch.getState);
  const aircraftWatchState = useSyncExternalStore(aircraftWatch.subscribe, aircraftWatch.getState);
  const areAircraftOn = isSceneLayerEnabled(derivedAppConfigRef.current.scene, "liveAircraft");
  useEffect(() => {
    if (areAircraftOn) {
      aircraftWatch.retry();
    }
  }, [aircraftWatch, areAircraftOn]);
  useEffect(() => {
    if (isFlightsOpen) {
      void loadEarthMap(session, "cityLabels").then(() =>
        setPlaces(session.earthMaps.cityLabels?.places ?? []),
      );
    }
  }, [isFlightsOpen, session]);
  // Without anyone looking at the present, nothing is asked of a provider.
  useEffect(() => {
    const update = (): void => {
      const isLooking = liveEnough && !document.hidden;
      flightWatch.setActive(isLooking);
      aircraftWatch.setActive(isLooking && areAircraftOn);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      flightWatch.setActive(false);
      aircraftWatch.setActive(false);
    };
  }, [aircraftWatch, areAircraftOn, flightWatch, liveEnough]);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const [controlsHeightPx, setControlsHeightPx] = useState(0);

  const storage = getLocalStorageIfAvailable();
  const alerts = useAlerts(session, scenario ? null : storage, liveEnough);
  const alertSources = alerts.sources;
  const alertMarksRef = useRef<HTMLDivElement | null>(null);

  /** Arms acquisition from config commits, never from a frame. */
  const syncLifecycleConsumers = useCallback(() => {
    const host = reviveDisposedDynamicLifecycleHost(
      lifecycleHostRef.current,
      lifecycleHostDeps(),
    );
    lifecycleHostRef.current = host;
    const { scene } = derivedAppConfigRef.current;
    const forAlerts = alertSources();
    armDynamicLifecycleConsumers(host, {
      cloudsIrOverlay: isSceneLayerEnabled(scene, "globalCloudsIr"),
      cloudParticipationOn: false,
      earthquakes: isSceneLayerEnabled(scene, "earthquakes") || forAlerts.earthquakes,
      earthquakesMaxAgeMs: isSceneLayerEnabled(scene, "earthquakes")
        ? earthquakeMaxAgeMs(earthquakePresentationFromScene(scene).maxAge)
        : 0,
      orbitalTracks: isSceneLayerEnabled(scene, "orbitalTracks") || forAlerts.orbitalTracks,
      aurora: isSceneLayerEnabled(scene, "aurora") || forAlerts.aurora,
      precipitation: isSceneLayerEnabled(scene, "precipitation"),
      trueColorClouds: isSceneLayerEnabled(scene, "trueColorClouds"),
      airTemperature: isSceneLayerEnabled(scene, "airTemperature"),
      airPressure: isSceneLayerEnabled(scene, "airPressure"),
      flowKinds: FLOW_KINDS.filter((kind) => isSceneLayerEnabled(scene, kind)),
      colorMapKinds: COLOR_MAP_KINDS.filter((kind) => isSceneLayerEnabled(scene, kind)),
      volcanoes: isSceneLayerEnabled(scene, "volcanoes") || forAlerts.volcanoes,
      floods: isSceneLayerEnabled(scene, "floods"),
      tropicalStorms: isSceneLayerEnabled(scene, "tropicalStorms") || forAlerts.tropicalStorms,
      stormRuns: isSceneLayerEnabled(scene, "tropicalStorms"),
      wildfires: isSceneLayerEnabled(scene, "wildfires"),
      lightning: isSceneLayerEnabled(scene, "lightning"),
      airQuality: isSceneLayerEnabled(scene, "airQuality"),
      airQualityPins: airQualityPins(derivedAppConfigRef.current),
      satelliteGroups: isSceneLayerEnabled(scene, "satellites")
        ? shownSatelliteGroups(satellitesPresentationFromScene(scene))
        : [],
      productTimeLiveEnough: clock.liveEnough,
      // A scenario must look the same every time, so it never reads the archives.
      ...(scenario === null
        ? {
            followedTime: () => ({
              utcMs: clock.productInstantMs,
              speed: isClockPaused(clock)
                ? 0
                : clockSpeed(clock, workingV2Ref.current.data),
            }),
          }
        : {}),
    });
    const usesTimeZoneMap =
      isSceneLayerEnabled(scene, "timeZones") || isSceneLayerEnabled(scene, "civilDates");
    if (session.timeZoneMap === null && usesTimeZoneMap) {
      loadTimeZoneMap().then(
        (map) => {
          session.timeZoneMap = map;
        },
        (error: unknown) => console.warn("No time zones on the map:", error),
      );
    }
    if (session.volcanoes === null && isSceneLayerEnabled(scene, "volcanoes")) {
      loadVolcanoList().then(
        (volcanoes) => {
          session.volcanoes = volcanoes;
        },
        (error: unknown) => console.warn("No list of volcanoes:", error),
      );
    }
    for (const id of EARTH_MAP_IDS) {
      if (isSceneLayerEnabled(scene, id)) {
        void loadEarthMap(session, id);
      }
    }
  }, [alertSources, clock, derivedAppConfigRef, lifecycleHostRef, scenario, session, workingV2Ref]);

  const [configHistory] = useState(createConfigHistory);

  const commitConfig = useCallback(
    (updater: (draft: LibrationConfigV2) => void, wholeInOwn = false) => {
      if (!ALLOW_PHASE3_MUTATIONS) {
        return;
      }
      commitWorkingV2Update(
        workingV2Ref,
        derivedAppConfigRef,
        registryRef,
        updater,
        ownV2Ref,
        wholeInOwn,
      );
      syncLifecycleConsumers();
      bumpConfigView();
    },
    [workingV2Ref, derivedAppConfigRef, ownV2Ref, registryRef, syncLifecycleConsumers],
  );

  const updateConfig = useCallback(
    (updater: (draft: LibrationConfigV2) => void, wholeInOwn = false) => {
      const before = workingV2Ref.current;
      commitConfig(updater, wholeInOwn);
      recordConfigChange(configHistory, before, workingV2Ref.current, performance.now());
    },
    [commitConfig, configHistory, workingV2Ref],
  );

  const undo = useCallback(() => {
    if (configHistory.done.length > 0) {
      commitConfig((draft) => undoConfigChange(configHistory, draft));
    }
  }, [commitConfig, configHistory]);
  const redo = useCallback(() => {
    if (configHistory.undone.length > 0) {
      commitConfig((draft) => redoConfigChange(configHistory, draft));
    }
  }, [commitConfig, configHistory]);

  const eventPlayback = useEventPlayback(clock, workingV2Ref, updateConfig);
  const publishEventPlayback = eventPlayback.publish;

  const applyWhole = useCallback(
    (apply: (draft: LibrationConfigV2) => void) => updateConfig(apply, true),
    [updateConfig],
  );
  const userPresetsUi = useUserPresets(storage, workingV2Ref, applyWhole);

  const onSetupShown = useCallback(() => {
    clearConfigHistory(configHistory);
    syncLifecycleConsumers();
    bumpConfigView();
  }, [configHistory, syncLifecycleConsumers]);
  const setupTurnsUi = useSetupTurns(
    session,
    scenario ? null : storage,
    userPresetsUi.presets,
    isConfigOpen,
    onSetupShown,
  );

  useEffect(() => {
    // Startup, live-enough flips and alerts: honor persisted enablement without waiting
    // for a Layers toggle.
    syncLifecycleConsumers();
  }, [alerts.ui.settings, liveEnough, syncLifecycleConsumers]);

  useEffect(() => {
    isConfigOpenRef.current = isConfigOpen;
    if (isConfigOpen) {
      setConfigPanelInstantMs(clock.productInstantMs);
    } else {
      setFirstConfigTab(undefined);
    }
  }, [clock, isConfigOpen]);

  useEffect(() => followPresentationScale(window), []);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => setControlsHeightPx(controls.offsetHeight));
    observer.observe(controls);
    return () => observer.disconnect();
  }, []);

  const isScenario = scenario !== null;
  useEffect(
    () => (isScenario ? undefined : keepMapView(view, getLocalStorageIfAvailable())),
    [isScenario, view],
  );

  const isIdle = useIdle(CONTROLS_IDLE_MS, isConfigOpen);
  const isWelcomeIdle = useIdle(WELCOME_IDLE_MS, !isWelcomeOpen);
  const closeWelcome = useCallback(() => {
    rememberWelcome(getLocalStorageIfAvailable());
    setIsWelcomeOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        if (!isConfigOpen) {
          if (view.clickedPlace === null && isWelcomeOpen) {
            closeWelcome();
          }
          view.clickedPlace = null;
          return;
        }
        e.preventDefault();
        setIsConfigOpen(false);
        return;
      }
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === "z" || key === "y")) {
        if (!hasItsOwnUndo(e.target)) {
          e.preventDefault();
          if (key === "y" || e.shiftKey) {
            redo();
          } else {
            undo();
          }
        }
        return;
      }
      if (key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTextEntryElement(e.target)) {
        e.preventDefault();
        flushSync(() => setIsConfigOpen(true));
        document.getElementById(SETTINGS_SEARCH_DOM_ID)?.focus();
        return;
      }
      if (key !== "c" && key !== "p" && key !== "t" && key !== "e" && key !== "f") {
        return;
      }
      if (e.repeat) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (isTextEntryElement(e.target)) {
        return;
      }
      e.preventDefault();
      if (key === "p") {
        setIsPerformanceShown((shown) => !shown);
      } else if (key === "t") {
        setIsTimelineOpen((open) => !open);
      } else if (key === "e") {
        togglePanel("events");
      } else if (key === "f") {
        togglePanel("flights");
      } else {
        setIsConfigOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeWelcome, isConfigOpen, isWelcomeOpen, redo, togglePanel, undo, view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    // StrictMode remounts this effect and disposes the host on cleanup.
    // Revive + re-arm from current config so later Layer toggles are not no-ops.
    syncLifecycleConsumers();

    const listener: AppFrameListener = {
      onConfigCommitted: bumpConfigView,
      onEventPlayback: publishEventPlayback,
      onDemoPaused: setDemoPaused,
      onLiveEnough: setLiveEnough,
      onProductInstant: (utcMs) => {
        if (Math.abs(utcMs - lastEclipsePanelPushRef.current) >= 400) {
          lastEclipsePanelPushRef.current = utcMs;
          setEclipsePanelInstantMs(utcMs);
        }
        if (isConfigOpenRef.current) {
          setConfigPanelInstantMs((prev) =>
            Math.abs(utcMs - prev) >= 1000 ||
            calendarMonthUtc1To12FromUnixMs(prev) !== calendarMonthUtc1To12FromUnixMs(utcMs)
              ? utcMs
              : prev,
          );
        }
      },
      onLiveDataStatus: setLiveDataStatus,
      onIssTrackable: setIssTrackable,
      onTargetCatalog: setTargetCatalog,
      onMapTop: setMapTopPx,
      onReadoutTop: setReadoutTopPx,
      onClickedPlace: (text, at) => {
        setClickedPlace((shown) => (isSameMapPointText(shown, text) ? shown : text));
        if (clickedPlaceRef.current) {
          placeMapPointReadout(clickedPlaceRef.current, at);
        }
      },
      onNoticePlaces: (places) => {
        if (alertMarksRef.current) {
          placeAlertMarks(alertMarksRef.current, places);
        }
      },
    };
    const stop = startCanvasSession(canvas, session, listener);
    return () => {
      stop();
      lifecycleHostRef.current.dispose();
    };
  }, [session, lifecycleHostRef, publishEventPlayback, syncLifecycleConsumers]);

  const eclipseInfoConfig = useMemo(() => workingV2Ref.current, [workingV2Ref, configViewTick]);

  const trackingTargetOptions = trackingTargetSelectModel(
    targetCatalog,
    trackableTargetAvailabilityFromCatalog(targetCatalog, issTrackable),
  );

  const { displayTime, displayChromeLayout } = derivedAppConfigRef.current;
  const aircraftStatus = areAircraftOn
    ? aircraftStatusText(aircraftWatchState, eclipsePanelInstantMs, liveEnough, flightClock(displayTime))
    : null;
  const isSkyShown = displayChromeLayout.skyPanelVisible === true;
  const toggleSky = (): void =>
    updateConfig((draft) => {
      draft.chrome.layout.skyPanelVisible = !isSkyShown;
    });

  const watched = flightWatchState.flight;
  const watchedTarget = watched && flightTrackableMapObjectId(watched.aircraft);
  const isFollowingFlight =
    watchedTarget !== null &&
    trackingTargetSelectValue(trackingSelection.target) === trackingTargetSelectValue(watchedTarget);
  const followFlight = (isFollowed: boolean): void =>
    view.select(
      setTrackingTarget(view.selection, isFollowed ? watchedTarget : null, view.availability),
    );
  const leaveFlight = (): void => {
    if (isFollowingFlight) {
      followFlight(false);
    }
  };

  const findFlight = (query: FlightQuery): void => {
    leaveFlight();
    void flightWatch.find(query);
  };

  const turnOffDemoTime = (): void => {
    if (derivedAppConfigRef.current.data.demoTime.enabled) {
      updateConfig((draft) => {
        draft.data.demoTime.enabled = false;
      });
    }
  };

  const returnToNow = (): void => {
    endNavigation(clock);
    turnOffDemoTime();
  };

  /** With its layer on, the place says more about it than the notice does. */
  const showNotice = ({ kind, at }: AlertNotice): void => {
    const layer = LAYER_OF_ALERT[kind];
    if (!isSceneLayerEnabled(derivedAppConfigRef.current.scene, layer)) {
      updateConfig((draft) => {
        draft.scene = applyLayerEnablementToScene(draft.scene, { [layer]: true });
      });
    }
    view.resetCamera();
    view.clickedPlace = { ...at, decimals: 1, withinDeg: 0.5 };
  };

  const shellClass = [
    "app-shell",
    isConfigOpen && "app-shell--config-open",
    isIdle && "app-shell--idle",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={shellClass}
      style={
        {
          "--map-top": `${mapTopPx}px`,
          "--readout-top": `${readoutTopPx}px`,
          "--controls-height": `${controlsHeightPx}px`,
        } as CSSProperties
      }
    >
      {import.meta.env.DEV && scenarioRuntime.kind === "applied" ? (
        <div
          className="visual-scenario-banner"
          data-visual-scenario={scenarioRuntime.id}
          data-visual-scenario-status="applied"
          role="status"
        >
          scenario: {scenarioRuntime.id} · {scenarioRuntime.startIsoUtc} · persistence isolated
        </div>
      ) : null}
      {import.meta.env.DEV && scenarioRuntime.kind === "unknown" ? (
        <div
          className="visual-scenario-banner visual-scenario-banner--error"
          data-visual-scenario-status="unknown"
          role="alert"
        >
          unknown scenario “{scenarioRuntime.requestedId}” — ordinary startup; the requested
          scenario was not applied
        </div>
      ) : null}
      <div className="app-main">
        <canvas ref={canvasRef} className="render-canvas" aria-hidden />
        {clickedPlace ? (
          <MapPointReadout
            text={clickedPlace}
            elementRef={clickedPlaceRef}
            onAddPin={(pin) => {
              view.clickedPlace = null;
              updateConfig((draft) => addPinAt(draft, pin));
            }}
            onWatchFlight={(query) => {
              view.clickedPlace = null;
              findFlight(query);
              setSidePanel("flights");
            }}
            onClose={() => {
              view.clickedPlace = null;
            }}
          />
        ) : null}
        <AlertMarks notices={alerts.notices} elementRef={alertMarksRef} />
      </div>
      <AlertNotices
        notices={alerts.notices}
        clock={flightClock(displayTime)}
        onShow={showNotice}
        onClose={alerts.close}
      />
      {isPerformanceShown ? <PerformanceOverlay profiler={session.profiler} /> : null}
      <EclipseInfoPanel
        config={eclipseInfoConfig}
        productInstantMs={eclipsePanelInstantMs}
        configOpen={isConfigOpen}
      />
      {isSkyShown ? (
        <SkyPanel
          displayTime={displayTime}
          productInstantMs={eclipsePanelInstantMs}
          onClose={toggleSky}
        />
      ) : null}
      {isEventsOpen ? (
        <EventPanel
          displayTime={displayTime}
          scene={derivedAppConfigRef.current.scene}
          productInstantMs={eclipsePanelInstantMs}
          isLive={liveEnough}
          onGoTo={({ utcMs }) =>
            seekClock(clock, derivedAppConfigRef.current.data, utcMs, Date.now(), {
              speedMultiplier: 1,
            })
          }
          onPlay={(event) => {
            const { fromMs, ...playback } = skyEventPlayback(event);
            seekClock(clock, derivedAppConfigRef.current.data, fromMs, Date.now(), {
              ...playback,
              paused: false,
            });
          }}
          onShowOnMap={(event) =>
            updateConfig((draft) => {
              draft.scene = showSkyEventOnMap(draft.scene, event);
            })
          }
          onLive={returnToNow}
          onClose={() => setSidePanel(null)}
        />
      ) : null}
      {isFlightsOpen ? (
        <FlightPanel
          displayTime={displayTime}
          state={flightWatchState}
          places={places}
          productInstantMs={eclipsePanelInstantMs}
          isLive={liveEnough}
          isLayerOn={isSceneLayerEnabled(derivedAppConfigRef.current.scene, "liveFlight")}
          isOnMap={targetCatalog.flights.some(({ id }) => id === watched?.aircraft)}
          isFollowing={isFollowingFlight}
          onFind={findFlight}
          areAllShown={areAircraftOn}
          allStatus={aircraftStatus}
          onShowAll={(areShown) =>
            updateConfig((draft) => {
              draft.scene = applyLayerEnablementToScene(draft.scene, { liveAircraft: areShown });
            })
          }
          onFollow={followFlight}
          onStop={() => {
            leaveFlight();
            flightWatch.stop();
          }}
          onShowOnMap={() =>
            updateConfig((draft) => {
              draft.scene = applyLayerEnablementToScene(draft.scene, { liveFlight: true });
            })
          }
          onLive={returnToNow}
          onClose={() => setSidePanel(null)}
        />
      ) : null}
      {isWelcomeOpen && !isSkyShown && sidePanel === null ? (
        <Welcome
          config={workingV2Ref.current}
          updateConfig={updateConfig}
          isIdle={isWelcomeIdle}
          onClose={closeWelcome}
          onShowCredits={() => {
            closeWelcome();
            setFirstConfigTab("about");
            setIsConfigOpen(true);
          }}
        />
      ) : null}
      <div ref={controlsRef} className="scene-controls">
        <div className="scene-controls__panel scene-toolbar">
          <label className="scene-toolbar__field">
            <span className="scene-toolbar__label">Target</span>
            <select
              className="scene-toolbar__select"
              aria-label="Tracking target"
              data-testid="tracking-target-select"
              value={trackingTargetSelectValue(trackingSelection.target)}
              onChange={(event) => {
                const parsed = tryParseTrackingTargetSelectValue(event.currentTarget.value);
                if (!parsed.ok) {
                  return;
                }
                view.select(setTrackingTarget(view.selection, parsed.target, view.availability));
              }}
            >
              {trackingTargetOptions.ungrouped.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
              {trackingTargetOptions.groups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="scene-toolbar__field">
            <span className="scene-toolbar__label">Mode</span>
            <select
              className="scene-toolbar__select"
              aria-label="Tracking mode"
              data-testid="tracking-mode-select"
              disabled={!isTrackingModeActive(trackingSelection)}
              value={trackingSelection.rememberedMode}
              onChange={(event) => {
                const mode = parseTrackingModeSelectValue(event.currentTarget.value);
                if (mode === null) {
                  return;
                }
                view.select(setTrackingMode(view.selection, mode));
              }}
            >
              <option value="longitude">Longitude</option>
              <option value="position">Position</option>
            </select>
          </label>
          <span className="scene-toolbar__divider" aria-hidden />
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label="Reset map view"
            disabled={cameraIsAtDefault}
            onClick={() => view.resetCamera()}
          >
            Reset view
          </button>
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label={isSkyShown ? "Hide the sky panel" : "Show the sky over the reference city"}
            aria-expanded={isSkyShown}
            onClick={toggleSky}
          >
            Sky
          </button>
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label={isEventsOpen ? "Hide the events" : "Show events in the sky"}
            aria-expanded={isEventsOpen}
            onClick={() => togglePanel("events")}
          >
            Events
          </button>
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label={isFlightsOpen ? "Hide the flights" : "Find a flight"}
            aria-expanded={isFlightsOpen}
            onClick={() => togglePanel("flights")}
          >
            Flights
          </button>
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label={isTimelineOpen ? "Close timeline" : "Open timeline"}
            aria-expanded={isTimelineOpen}
            onClick={() => setIsTimelineOpen((open) => !open)}
          >
            Timeline
          </button>
          <button
            type="button"
            className="scene-toolbar__button"
            aria-label={
              isConfigOpen ? "Close configuration panel" : "Open configuration panel"
            }
            aria-expanded={isConfigOpen}
            aria-controls={CONFIG_PANEL_DOM_ID}
            onClick={() => {
              setIsConfigOpen((open) => !open);
            }}
          >
            Config
          </button>
        </div>
        {isTimelineOpen ? (
          <div className="scene-controls__panel">
            <Timeline
              clock={clock}
              configuredData={() => derivedAppConfigRef.current.data}
              topBandMode={displayTime.topBandMode}
              resolvedReferenceTimeZone={resolveReferenceFrameCivilTimeZone(displayTime)}
              onLive={turnOffDemoTime}
            />
          </div>
        ) : null}
      </div>
      {isConfigOpen ? (
        <div
          className="config-overlay-host"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${CONFIG_PANEL_DOM_ID}-title`}
        >
          <ConfigShell
            panelDomId={CONFIG_PANEL_DOM_ID}
            onClose={() => setIsConfigOpen(false)}
            initialTabId={firstConfigTab}
            onShowWelcome={() => {
              setIsConfigOpen(false);
              setSidePanel(null);
              if (isSkyShown) {
                toggleSky();
              }
              setIsWelcomeOpen(true);
            }}
            workingV2Ref={workingV2Ref}
            updateConfig={updateConfig}
            historyUi={{
              canUndo: configHistory.done.length > 0,
              canRedo: configHistory.undone.length > 0,
              onUndo: undo,
              onRedo: redo,
            }}
            productInstantMs={configPanelInstantMs}
            productTimeLiveEnough={liveEnough}
            issConfigStatusHint={liveDataStatus.issHint}
            earthquakeConfigStatusHint={liveDataStatus.earthquakeHint}
            earthquakeProvenance={liveDataStatus.earthquakeProvenance}
            cloudsConfigStatusHint={liveDataStatus.cloudsHint}
            cloudsProvenance={liveDataStatus.cloudsProvenance}
            auroraStatus={liveDataStatus.aurora}
            precipitationStatus={liveDataStatus.precipitation}
            trueColorCloudsStatus={liveDataStatus.trueColorClouds}
            weatherStatuses={liveDataStatus.weather}
            colorMapStatuses={liveDataStatus.colorMaps}
            volcanoStatus={liveDataStatus.volcanoes}
            floodStatus={liveDataStatus.floods}
            tropicalStormStatus={liveDataStatus.tropicalStorms}
            wildfireStatus={liveDataStatus.wildfires}
            lightningStatus={liveDataStatus.lightning}
            airQualityStatus={liveDataStatus.airQuality}
            satelliteStatus={liveDataStatus.satellites}
            aircraftStatus={aircraftStatus}
            onAccountChange={() => aircraftWatch.forget()}
            archiveStatuses={liveDataStatus.archive}
            userPresetsUi={ALLOW_PHASE3_MUTATIONS ? userPresetsUi : undefined}
            setupTurnsUi={ALLOW_PHASE3_MUTATIONS ? setupTurnsUi : undefined}
            alertsUi={alerts.ui}
            demoTransport={{
              paused: demoPaused,
              onPause: () => {
                clock.pendingTransport = "pause";
              },
              onResume: () => {
                clock.pendingTransport = "resume";
              },
              onReset: () => {
                clock.pendingTransport = "reset";
              },
            }}
            eventPlaybackSession={eventPlayback.session}
          />
        </div>
      ) : null}
    </div>
  );
}
