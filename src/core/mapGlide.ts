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

/** Moving the map smoothly from one view to another, even when their reference frames differ. */

import type { SceneCamera } from "./sceneCamera";
import { isPositionLockedSceneReferenceFrame, type SceneReferenceFrame } from "./sceneReferenceFrame";

/** What a camera shows, whatever its frame: the place at the centre and the share of the world. */
export type GeographicView = {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly span: number;
};

/** Longitude is continuous, as the frame's own is. */
export function geographicViewOf(camera: SceneCamera, frame: SceneReferenceFrame): GeographicView {
  const origin = originOf(frame);
  return {
    lonDeg: origin.lonDeg + (camera.centerU - 0.5) * 360,
    latDeg: origin.latDeg - (camera.centerV - 0.5) * 180,
    span: 1 / camera.scale,
  };
}

export function sceneCameraOf(view: GeographicView, frame: SceneReferenceFrame): SceneCamera {
  const origin = originOf(frame);
  return {
    scale: 1 / view.span,
    centerU: 0.5 + (view.lonDeg - origin.lonDeg) / 360,
    centerV: 0.5 - (view.latDeg - origin.latDeg) / 180,
  };
}

/**
 * The view part of the way between two, easing in and out. All three values move together, which
 * keeps the way between two views that lie within the poles within them too.
 */
export function viewBetween(from: GeographicView, to: GeographicView, progress: number): GeographicView {
  const moved = progress * progress * (3 - 2 * progress);
  const between = (a: number, b: number): number => a + (b - a) * moved;
  return {
    lonDeg: between(from.lonDeg, to.lonDeg),
    latDeg: between(from.latDeg, to.latDeg),
    span: between(from.span, to.span),
  };
}

function originOf(frame: SceneReferenceFrame): { lonDeg: number; latDeg: number } {
  return {
    lonDeg: frame.kind === "anchored" ? frame.continuousAnchorLonDeg : 0,
    latDeg: isPositionLockedSceneReferenceFrame(frame) ? frame.anchorLatDeg : 0,
  };
}
