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
 * The map view as text, for the address bar and for storage (ADR 0042).
 *
 * `track` is the tracked object, `lock` how the map is held to it, `zoom` the scale, and `at` the
 * middle of the map as `latitude,longitude`: a place on Earth, or an offset from the tracked
 * object. Whatever is at its default is left out, so the ordinary view is an empty string.
 * A followed flight is left out with the view around it: it is there only while it is watched (ADR 0057).
 */

import {
  IDENTITY_SCENE_CAMERA,
  clampSceneCamera,
  type SceneCamera,
  type SceneCameraCoverPolicy,
} from "../core/sceneCamera";
import {
  DEFAULT_TRACKING_LOCK_MODE,
  DEFAULT_TRACKING_SELECTION,
  isTrackingSelectionPositionLocked,
  parseTrackingModeSelectValue,
  trackingTargetSelectValue,
  tryParseTrackingTargetSelectValue,
  type TrackingSelectionState,
} from "../core/trackingSelection";
import type { TrackableMapObjectId } from "../core/trackableMapObject";

export const MAP_VIEW_LOCAL_STORAGE_KEY = "libration.mapView.v1";

const PARAMS = ["track", "lock", "zoom", "at"] as const;

export type MapViewState = {
  readonly selection: TrackingSelectionState;
  readonly camera: SceneCamera;
  readonly coverPolicy: SceneCameraCoverPolicy;
};

export const DEFAULT_MAP_VIEW_STATE: MapViewState = {
  selection: DEFAULT_TRACKING_SELECTION,
  camera: IDENTITY_SCENE_CAMERA,
  coverPolicy: "off",
};

const rounded = (value: number): number => Number(value.toFixed(3));

const isFlight = (target: TrackableMapObjectId | null): boolean =>
  typeof target === "object" && target?.kind === "flight";

export function formatMapViewState(view: MapViewState): string {
  const { selection, camera, coverPolicy } = isFlight(view.selection.target)
    ? { ...DEFAULT_MAP_VIEW_STATE, selection: { ...view.selection, target: null } }
    : view;
  const params: string[] = [];
  if (selection.target !== null) {
    const target = encodeURIComponent(trackingTargetSelectValue(selection.target));
    params.push(`track=${target.replace("%3A", ":")}`);
  }
  if (selection.rememberedMode !== DEFAULT_TRACKING_LOCK_MODE) {
    params.push(`lock=${selection.rememberedMode}`);
  }
  // An automatic scale follows the tracked object, so there is nothing to record.
  const scale = rounded(camera.scale);
  if (coverPolicy === "manual" || (coverPolicy === "off" && scale !== 1)) {
    params.push(`zoom=${scale}`);
  }
  const turns = camera.centerU - 0.5;
  const lonDeg = rounded((turns - Math.round(turns)) * 360);
  const latDeg = rounded((0.5 - camera.centerV) * 180);
  if (lonDeg !== 0 || latDeg !== 0) {
    params.push(`at=${latDeg},${lonDeg}`);
  }
  return params.join("&");
}

/** Null when `search` says nothing about the view. Parts that make no sense are ignored. */
export function parseMapViewState(search: string): MapViewState | null {
  const params = new URLSearchParams(search);
  if (!PARAMS.some((name) => params.has(name))) {
    return null;
  }
  const rememberedMode =
    parseTrackingModeSelectValue(params.get("lock") ?? "") ?? DEFAULT_TRACKING_LOCK_MODE;
  const track = params.get("track");
  const parsed = track === null ? null : tryParseTrackingTargetSelectValue(track);
  if (parsed?.ok === false || isFlight(parsed?.target ?? null)) {
    // The rest was framed around an object that cannot be identified.
    return { ...DEFAULT_MAP_VIEW_STATE, selection: { target: null, rememberedMode } };
  }
  const selection = { target: parsed?.ok ? parsed.target : null, rememberedMode };
  const zoom = finiteNumber(params.get("zoom"));
  const [latDeg, lonDeg] = parseCenter(params.get("at"));
  const camera = {
    scale: zoom ?? 1,
    centerU: 0.5 + lonDeg / 360,
    centerV: 0.5 - latDeg / 180,
  };
  if (selection.target === null) {
    return { selection, camera: clampSceneCamera(camera), coverPolicy: "off" };
  }
  // How far this camera may go depends on where the object is, so `MapView` clamps it then.
  const automatic = isTrackingSelectionPositionLocked(selection) ? "auto" : "off";
  return {
    selection,
    camera,
    coverPolicy: automatic === "auto" && zoom !== null ? "manual" : automatic,
  };
}

/** `search` with its view replaced and every other parameter left as it was. */
export function searchWithMapView(search: string, view: string): string {
  const others = search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => part !== "" && !PARAMS.some((name) => name === part.split("=")[0]));
  const next = [...others, view].filter(Boolean).join("&");
  return next === "" ? "" : `?${next}`;
}

/** The view to start with: the one in the address, else the saved one, else the default. */
export function resolveStartupMapView(search: string, storage: Storage | null): MapViewState {
  return parseMapViewState(search) ?? parseMapViewState(savedView(storage)) ?? DEFAULT_MAP_VIEW_STATE;
}

function savedView(storage: Storage | null): string {
  try {
    return storage?.getItem(MAP_VIEW_LOCAL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function finiteNumber(text: string | null): number | null {
  const value = text === null || text.trim() === "" ? NaN : Number(text);
  return Number.isFinite(value) ? value : null;
}

function parseCenter(text: string | null): readonly [latDeg: number, lonDeg: number] {
  const parts = (text ?? "").split(",").map(finiteNumber);
  const [latDeg, lonDeg] = parts;
  if (parts.length !== 2 || latDeg == null || lonDeg == null) {
    return [0, 0];
  }
  return Math.abs(latDeg) <= 180 && Math.abs(lonDeg) <= 360 ? [latDeg, lonDeg] : [0, 0];
}
