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

/** Records the map view in the address bar and in storage as the user changes it. */

import type { MapView } from "./mapView";
import {
  MAP_VIEW_LOCAL_STORAGE_KEY,
  formatMapViewState,
  searchWithMapView,
} from "./mapViewState";

/** Long enough that a scroll or a run of clicks is written once. Browsers limit address changes. */
const SETTLE_MS = 400;

/** Starts recording; the returned function stops, after writing what is waiting. */
export function keepMapView(view: MapView, storage: Storage | null): () => void {
  let waiting: string | null = null;
  let timer: number | undefined;

  const showInAddress = (text: string): void => {
    const { pathname, search, hash } = window.location;
    const next = searchWithMapView(search, text);
    if (next === search) {
      return;
    }
    try {
      window.history.replaceState(window.history.state, "", `${pathname}${next}${hash}`);
    } catch {
      // The browser refused, because changes came too often. The next one will be written.
    }
  };

  const write = (): void => {
    window.clearTimeout(timer);
    if (waiting === null) {
      return;
    }
    const text = waiting;
    waiting = null;
    showInAddress(text);
    try {
      storage?.setItem(MAP_VIEW_LOCAL_STORAGE_KEY, text);
    } catch {
      // Quota, private mode, or disabled storage
    }
  };

  // A view that came from storage shows in the address too. One that came from the address is not
  // saved until the user changes it, so opening someone's link does not replace their own view.
  showInAddress(formatMapViewState(view.state));
  view.onUserChange = () => {
    waiting = formatMapViewState(view.state);
    window.clearTimeout(timer);
    timer = window.setTimeout(write, SETTLE_MS);
  };
  window.addEventListener("pagehide", write);
  return () => {
    write();
    view.onUserChange = null;
    window.removeEventListener("pagehide", write);
  };
}
