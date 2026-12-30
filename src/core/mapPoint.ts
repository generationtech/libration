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

/** A clicked place on the map: which place it is, where it is drawn, and what is said about it. */

import {
  canonicalLatitudeDegFromSceneY,
  canonicalLongitudeDegFromSceneX,
  sceneXFromLongitudeDeg,
  sceneYFromLatitudeDeg,
  type SceneCamera,
} from "./sceneCamera";
import { canonicalLongitudeDeg, wrappedLongitudeDeltaDeg } from "./longitudeContinuity";
import type { SceneReferenceFrame } from "./sceneReferenceFrame";
import { subsolarPoint } from "./subsolarPoint";
import { formatWallClockInTimeZone } from "./timeFormat";

export type MapPoint = {
  readonly lonDeg: number;
  readonly latDeg: number;
  /** As many decimals as the map's scale could tell apart when the place was clicked. */
  readonly decimals: number;
};

export type MapPointView = {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly camera: SceneCamera;
  readonly frame: SceneReferenceFrame;
};

export type MapPointText = { readonly position: string; readonly solarTime: string };

/** The place under a point of the scene, or null beyond a pole. */
export function mapPointAtScenePoint(
  at: { readonly x: number; readonly y: number },
  { widthPx, heightPx, camera, frame }: MapPointView,
): MapPoint | null {
  const latDeg = canonicalLatitudeDegFromSceneY(at.y, heightPx, camera, frame);
  // Beyond a pole the latitude is clamped, so it no longer belongs to the point asked about.
  if (!(Math.abs(sceneYFromLatitudeDeg(latDeg, heightPx, camera, frame) - at.y) < 1)) {
    return null;
  }
  const lonDeg = canonicalLongitudeDegFromSceneX(at.x, widthPx, camera, frame);
  const degreesPerPixel = 360 / (widthPx * camera.scale);
  return {
    lonDeg: canonicalLongitudeDeg(lonDeg),
    latDeg,
    decimals: degreesPerPixel < 0.05 ? 2 : 1,
  };
}

/** Where a place is in the scene, on whichever copy of the world is in view, or null outside it. */
export function scenePointOfMapPoint(
  point: MapPoint,
  { widthPx, heightPx, camera, frame }: MapPointView,
): { x: number; y: number } | null {
  const world = widthPx * camera.scale;
  const y = sceneYFromLatitudeDeg(point.latDeg, heightPx, camera, frame);
  const x = sceneXFromLongitudeDeg(point.lonDeg, widthPx, camera, frame);
  const inView = ((x % world) + world) % world;
  return inView <= widthPx && y >= 0 && y <= heightPx ? { x: inView, y } : null;
}

export function describeMapPoint(point: MapPoint, utcMs: number, hour12: boolean): MapPointText {
  const angle = (deg: number, positive: string, negative: string): string => {
    const size = Math.abs(deg).toFixed(point.decimals);
    return Number(size) % 180 === 0 ? `${size}°` : `${size}° ${deg > 0 ? positive : negative}`;
  };
  return {
    position: `${angle(point.latDeg, "N", "S")}, ${angle(point.lonDeg, "E", "W")}`,
    solarTime: formatWallClockInTimeZone(solarClockMs(point.lonDeg, utcMs), "UTC", hour12, {
      includeSeconds: false,
    }),
  };
}

const MS_PER_DEGREE = 86_400_000 / 360;

/** Time by the Sun: noon is when the Sun on the map is due north, due south, or overhead. */
function solarClockMs(lonDeg: number, utcMs: number): number {
  const pastNoonDeg = wrappedLongitudeDeltaDeg(subsolarPoint(utcMs).lonDeg, lonDeg);
  return (pastNoonDeg + 180) * MS_PER_DEGREE;
}
