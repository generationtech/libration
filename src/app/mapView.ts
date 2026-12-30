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
 * How the map is being viewed: camera, tracking selection, and the reference frame they produce.
 * Runtime-only; the frame loop and pointer input change it between React renders.
 */

import {
  IDENTITY_SCENE_CAMERA,
  applyAutomaticSceneCoverScale,
  defaultSceneCameraForCover,
  isSceneCameraAtFrameDefault,
  sceneCameraCoverPolicyAfterFrameKindChange,
  sceneCameraVerticalExtentFromFrame,
  type SceneCamera,
  type SceneCameraCoverPolicy,
} from "../core/sceneCamera";
import {
  nextAnchorContinuousLonDeg,
  sceneCameraAfterReferenceFrameKindChange,
} from "../core/sceneFrameAnchor";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "../core/sceneReferenceFrame";
import type { TrackableMapObjectCanonicalPosition } from "../core/trackableMapObject";
import type { TrackableMapObjectHitTarget } from "../core/trackableMapObjectHit";
import {
  DEFAULT_TRACKING_SELECTION,
  applyTrackingTargetAvailability,
  isTrackingSelectionPositionLocked,
  sceneReferenceFrameFromTrackingSelection,
  trackingSelectionTransition,
  type TrackableTargetAvailability,
  type TrackingSelectionState,
} from "../core/trackingSelection";
import type { SceneLayerViewportPx } from "../renderer/types";

export type ScenePoint = { x: number; y: number };

export type MapViewListener = {
  onSelection: (selection: TrackingSelectionState) => void;
  onCameraAtDefault: (atDefault: boolean) => void;
};

export class MapView {
  camera: SceneCamera = IDENTITY_SCENE_CAMERA;
  coverPolicy: SceneCameraCoverPolicy = "off";
  /** True while a drag owns the camera, which holds off automatic cover scaling. */
  panning = false;
  frame: SceneReferenceFrame = EARTH_FIXED_SCENE_REFERENCE_FRAME;
  selection: TrackingSelectionState = DEFAULT_TRACKING_SELECTION;
  availability: TrackableTargetAvailability = { moon: true, sun: true, iss: false };
  /** Where the latest frame put the scene on the canvas; null before the first one. */
  layout: { canvasCssWidth: number; canvasCssHeight: number; scene: SceneLayerViewportPx } | null =
    null;
  hitTargets: TrackableMapObjectHitTarget[] = [];
  /** Hover position in scene CSS pixels, or null when nothing is hovered. */
  pointer: ScenePoint | null = null;
  private anchorLonDeg: number | null = null;

  constructor(private readonly listener: MapViewListener) {}

  get verticalExtent(): ReturnType<typeof sceneCameraVerticalExtentFromFrame> {
    return sceneCameraVerticalExtentFromFrame(this.frame);
  }

  select(next: TrackingSelectionState): void {
    const transition = trackingSelectionTransition(this.selection, next);
    if (!transition.selectionChanged) {
      return;
    }
    if (transition.reinitializeContinuity) {
      this.anchorLonDeg = null;
    }
    if (transition.reinitializeCamera) {
      this.coverPolicy = sceneCameraCoverPolicyAfterFrameKindChange(
        isTrackingSelectionPositionLocked(next),
      );
      this.camera = sceneCameraAfterReferenceFrameKindChange();
      this.listener.onCameraAtDefault(true);
    }
    this.selection = next;
    this.listener.onSelection(next);
  }

  /** Records what can be tracked now, dropping a selection that no longer can be. */
  setAvailability(available: TrackableTargetAvailability): void {
    this.availability = available;
    this.select(applyTrackingTargetAvailability(this.selection, available));
  }

  /** Moves the reference frame to the tracked object, or back to Earth when it has no position. */
  follow(position: TrackableMapObjectCanonicalPosition | null): void {
    if (position === null) {
      this.anchorLonDeg = null;
      this.frame = EARTH_FIXED_SCENE_REFERENCE_FRAME;
    } else {
      this.anchorLonDeg = nextAnchorContinuousLonDeg({
        previousContinuousLonDeg: this.anchorLonDeg,
        nextCanonicalLonDeg: position.lonDeg,
        policy: "follow",
      });
      this.frame = sceneReferenceFrameFromTrackingSelection(
        this.selection,
        this.anchorLonDeg,
        position.latDeg,
      );
    }
    if (this.coverPolicy === "auto" && !this.panning) {
      this.camera = applyAutomaticSceneCoverScale(this.camera, this.verticalExtent);
    }
  }

  resetCamera(): void {
    const positionLocked = isTrackingSelectionPositionLocked(this.selection);
    this.coverPolicy = sceneCameraCoverPolicyAfterFrameKindChange(positionLocked);
    this.camera = positionLocked
      ? defaultSceneCameraForCover(this.verticalExtent)
      : IDENTITY_SCENE_CAMERA;
    this.listener.onCameraAtDefault(true);
  }

  /** Call when a drag starts: the camera is about to leave its default. */
  beginPan(): void {
    this.panning = true;
    this.pointer = null;
    this.listener.onCameraAtDefault(false);
  }

  /** Call after a manual camera change settles. */
  reportCamera(): void {
    this.listener.onCameraAtDefault(
      isSceneCameraAtFrameDefault(this.camera, this.frame, this.coverPolicy),
    );
  }
}
