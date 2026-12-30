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
 * The frame loop and pointer input change it between React renders. `keepMapView.ts` records it.
 */

import {
  IDENTITY_SCENE_CAMERA,
  applyAutomaticSceneCoverScale,
  clampSceneCamera,
  defaultSceneCameraForCover,
  isSceneCameraAtFrameDefault,
  sceneCameraCoverPolicyAfterFrameKindChange,
  sceneCameraVerticalExtentFromFrame,
  type SceneCamera,
  type SceneCameraCoverPolicy,
} from "../core/sceneCamera";
import type { MapPoint } from "../core/mapPoint";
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
  applyTrackingTargetAvailability,
  isTrackableTargetAvailable,
  isTrackingSelectionPositionLocked,
  sceneReferenceFrameFromTrackingSelection,
  trackingSelectionTransition,
  type TrackableTargetAvailability,
  type TrackingSelectionState,
} from "../core/trackingSelection";
import type { SceneLayerViewportPx } from "../renderer/types";
import { DEFAULT_MAP_VIEW_STATE, type MapViewState } from "./mapViewState";

export type ScenePoint = { x: number; y: number };

export type MapViewListener = {
  onSelection: (selection: TrackingSelectionState) => void;
  onCameraAtDefault: (atDefault: boolean) => void;
};

export class MapView {
  camera: SceneCamera;
  coverPolicy: SceneCameraCoverPolicy;
  /** True while a drag owns the camera, which holds off automatic cover scaling. */
  panning = false;
  frame: SceneReferenceFrame = EARTH_FIXED_SCENE_REFERENCE_FRAME;
  selection: TrackingSelectionState;
  availability: TrackableTargetAvailability = { moon: true, sun: true, iss: false };
  /** Where the latest frame put the scene on the canvas; null before the first one. */
  layout: { canvasCssWidth: number; canvasCssHeight: number; scene: SceneLayerViewportPx } | null =
    null;
  hitTargets: TrackableMapObjectHitTarget[] = [];
  /** Hover position in scene CSS pixels, or null when nothing is hovered. */
  pointer: ScenePoint | null = null;
  /** The place the user clicked, kept while the map moves under it. */
  clickedPlace: MapPoint | null = null;
  /** Called when the user changes the view, but not when the view changes by itself. */
  onUserChange: (() => void) | null = null;
  private anchorLonDeg: number | null = null;
  /**
   * True until the tracked object has been available once in the present, for a view that started
   * with it or that has been to another time.
   */
  private awaitingTarget: boolean;
  /** The camera this view started with, until the object it is framed around has a position. */
  private startCamera: Pick<MapViewState, "camera" | "coverPolicy"> | null = null;

  constructor(
    private readonly listener: MapViewListener,
    start: MapViewState = DEFAULT_MAP_VIEW_STATE,
  ) {
    this.selection = start.selection;
    this.awaitingTarget = start.selection.target !== null;
    if (this.awaitingTarget) {
      this.camera = IDENTITY_SCENE_CAMERA;
      this.coverPolicy = sceneCameraCoverPolicyAfterFrameKindChange(
        isTrackingSelectionPositionLocked(start.selection),
      );
      this.startCamera = start;
    } else {
      this.camera = start.camera;
      this.coverPolicy = start.coverPolicy;
    }
  }

  get state(): MapViewState {
    const { camera, coverPolicy } = this.startCamera ?? this;
    return { selection: this.selection, camera, coverPolicy };
  }

  get verticalExtent(): ReturnType<typeof sceneCameraVerticalExtentFromFrame> {
    return sceneCameraVerticalExtentFromFrame(this.frame);
  }

  select(next: TrackingSelectionState): void {
    if (this.applySelection(next)) {
      this.onUserChange?.();
    }
  }

  private applySelection(next: TrackingSelectionState): boolean {
    const transition = trackingSelectionTransition(this.selection, next);
    if (!transition.selectionChanged) {
      return false;
    }
    if (transition.reinitializeContinuity) {
      this.anchorLonDeg = null;
      this.awaitingTarget = false;
    }
    if (transition.reinitializeCamera) {
      this.startCamera = null;
      this.coverPolicy = sceneCameraCoverPolicyAfterFrameKindChange(
        isTrackingSelectionPositionLocked(next),
      );
      this.camera = sceneCameraAfterReferenceFrameKindChange();
      this.listener.onCameraAtDefault(true);
    }
    this.selection = next;
    this.listener.onSelection(next);
    return true;
  }

  /**
   * Records what can be tracked now, dropping a selection that no longer can be. `expected` adds
   * what is still loading, which is waited for when the view started with it or the time is moved.
   */
  setAvailability(
    available: TrackableTargetAvailability,
    expected: TrackableTargetAvailability = available,
    isTimeMoved = false,
  ): void {
    this.availability = available;
    const { target } = this.selection;
    if (isTimeMoved) {
      this.awaitingTarget = target !== null;
    } else if (target !== null && isTrackableTargetAvailable(target, available)) {
      this.awaitingTarget = false;
    }
    this.applySelection(
      applyTrackingTargetAvailability(this.selection, this.awaitingTarget ? expected : available),
    );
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
      this.applyStartCamera();
    }
    if (this.coverPolicy === "auto" && !this.panning) {
      this.camera = applyAutomaticSceneCoverScale(this.camera, this.verticalExtent);
    }
  }

  private applyStartCamera(): void {
    if (this.startCamera === null) {
      return;
    }
    const { camera, coverPolicy } = this.startCamera;
    this.startCamera = null;
    this.coverPolicy = coverPolicy;
    this.camera = clampSceneCamera(
      coverPolicy === "auto" ? applyAutomaticSceneCoverScale(camera, this.verticalExtent) : camera,
      this.verticalExtent,
    );
    this.reportCameraAtDefault();
  }

  resetCamera(): void {
    this.startCamera = null;
    const positionLocked = isTrackingSelectionPositionLocked(this.selection);
    this.coverPolicy = sceneCameraCoverPolicyAfterFrameKindChange(positionLocked);
    this.camera = positionLocked
      ? defaultSceneCameraForCover(this.verticalExtent)
      : IDENTITY_SCENE_CAMERA;
    this.listener.onCameraAtDefault(true);
    this.onUserChange?.();
  }

  /** Call when a drag starts: the camera is about to leave its default. */
  beginPan(): void {
    this.startCamera = null;
    this.panning = true;
    this.pointer = null;
    this.listener.onCameraAtDefault(false);
  }

  /** Call after a manual camera change settles. */
  reportCamera(): void {
    this.startCamera = null;
    this.reportCameraAtDefault();
    this.onUserChange?.();
  }

  private reportCameraAtDefault(): void {
    this.listener.onCameraAtDefault(
      isSceneCameraAtFrameDefault(this.camera, this.frame, this.coverPolicy),
    );
  }
}
