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

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { NO_ALERTS, type AlertSettings } from "../config/alertSettings";
import { alertsAt, type AlertPlace } from "../core/alerts";
import { flightClock } from "../components/flights/flightClock";
import { alertFacts, alertPlaces, sourcesForAlerts, type AlertSources } from "./alertFacts";
import { playAlertSound } from "./alertSound";
import { AlertWatch, type AlertNotice } from "./alertWatch";
import type { AppSession } from "./appFrame";

export type AlertsUi = {
  settings: AlertSettings;
  places: () => readonly AlertPlace[];
  change: (settings: AlertSettings) => void;
  playSound: () => void;
};

const CHECK_MS = 15_000;
/** A source that was just armed answers within seconds. */
const FIRST_CHECK_MS = 3000;

const NO_NOTICES: readonly AlertNotice[] = [];

/** `storage` is null where no alerts are wanted, and `isNow` false while the map shows another time. */
export function useAlerts(
  session: AppSession,
  storage: Storage | null,
  isNow: boolean,
): {
  ui: AlertsUi;
  notices: readonly AlertNotice[];
  close: (key: string) => void;
  /** What to read at this moment, for arming it. */
  sources: () => AlertSources;
} {
  const { workingV2Ref, ownV2Ref, derivedAppConfigRef, lifecycleHostRef, clock, view } = session;
  const [watch] = useState(() => new AlertWatch(storage, playAlertSound));
  const { settings, notices: kept } = useSyncExternalStore(watch.subscribe, watch.getState);
  const notices = isNow ? kept : NO_NOTICES;

  const places = useCallback(
    () => alertPlaces(ownV2Ref.current ?? workingV2Ref.current),
    [ownV2Ref, workingV2Ref],
  );
  const sources = useCallback(
    () =>
      sourcesForAlerts(
        storage !== null && clock.liveEnough ? watch.getState().settings : NO_ALERTS,
        places().length > 0,
      ),
    [clock, places, storage, watch],
  );

  const isWatching =
    storage !== null &&
    isNow &&
    (settings.earthquakes.on ||
      settings.eruptions.on ||
      settings.storms.on ||
      settings.aurora.on ||
      settings.iss.on);
  useEffect(() => {
    if (!isWatching) return;
    const check = (): void => {
      const nowMs = Date.now();
      const data = lifecycleHostRef.current.attachForProductInstant(nowMs, { wallClockUtcMs: nowMs });
      const alerts = alertsAt(
        alertFacts(data, sources(), nowMs),
        watch.getState().settings,
        places(),
        nowMs,
        flightClock(derivedAppConfigRef.current.displayTime),
      );
      watch.check(alerts, nowMs);
    };
    const first = window.setTimeout(check, FIRST_CHECK_MS);
    const timer = window.setInterval(check, CHECK_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [derivedAppConfigRef, isWatching, lifecycleHostRef, places, settings, sources, watch]);

  useEffect(() => {
    view.noticePlaces = notices.map(({ at }) => at);
  }, [notices, view]);

  const ui = useMemo(
    () => ({
      settings,
      places,
      change: (next: AlertSettings) => watch.change(next),
      playSound: playAlertSound,
    }),
    [places, settings, watch],
  );
  const close = useCallback((key: string) => watch.close(key), [watch]);
  return { ui, notices, close, sources };
}
