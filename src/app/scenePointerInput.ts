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

/** Pointer and wheel input on the canvas: pan, zoom, hover, and click to track. */

import {
  SCENE_CAMERA_PAN_DRAG_THRESHOLD_PX,
  panSceneCameraBySceneDelta,
  sceneCameraCoverPolicyAfterManualZoom,
  sceneCameraFromWheelDelta,
  wheelDeltaYToPixels,
  zoomSceneCameraAboutScenePoint,
  type SceneCamera,
} from "../core/sceneCamera";
import { applyTrackableMapObjectClick, pickTrackableMapObjectHit } from "../core/trackableMapObjectHit";
import { canvasClientPointToSceneCss } from "../renderer/sceneViewportLayout";
import type { MapView, ScenePoint } from "./mapView";

type PanDrag = { pointerId: number; start: ScenePoint; origin: SceneCamera; active: boolean };

/** Starts listening; the returned function stops. */
export function attachScenePointerInput(canvas: HTMLCanvasElement, view: MapView): () => void {
  let drag: PanDrag | null = null;

  const scenePoint = (event: MouseEvent): ScenePoint | null =>
    view.layout &&
    canvasClientPointToSceneCss({
      clientX: event.clientX,
      clientY: event.clientY,
      canvasRect: canvas.getBoundingClientRect(),
      canvasCssWidth: view.layout.canvasCssWidth,
      canvasCssHeight: view.layout.canvasCssHeight,
      sceneLayerViewportPx: view.layout.scene,
    });

  /** Like `scenePoint`, but still answers when a drag has left the scene. */
  const scenePointOutside = (event: MouseEvent): ScenePoint | null => {
    const inside = scenePoint(event);
    const { layout } = view;
    if (inside !== null || layout === null) {
      return inside;
    }
    const rect = canvas.getBoundingClientRect();
    const { canvasCssWidth, canvasCssHeight, scene } = layout;
    const sizes = [
      rect.width,
      rect.height,
      canvasCssWidth,
      canvasCssHeight,
      scene.width,
      scene.height,
    ];
    if (!sizes.every((size) => size > 0)) {
      return null;
    }
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvasCssWidth - scene.x,
      y: ((event.clientY - rect.top) / rect.height) * canvasCssHeight - scene.y,
    };
  };

  const showCursor = (point: ScenePoint | null): void => {
    canvas.classList.remove("is-panning");
    if (point === null) {
      canvas.style.cursor = "";
      return;
    }
    const hit = pickTrackableMapObjectHit(view.hitTargets, point.x, point.y);
    canvas.style.cursor = hit !== null ? "pointer" : "grab";
  };

  const showPanningCursor = (): void => {
    canvas.classList.add("is-panning");
    canvas.style.cursor = "grabbing";
  };

  const endDrag = (event: PointerEvent): void => {
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    const wasActive = drag.active;
    drag = null;
    view.panning = false;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    const point = scenePoint(event);
    showCursor(point);
    if (wasActive) {
      view.reportCamera();
      view.pointer = point;
    }
  };

  /** Moves the camera with the drag; false while the drag is still within the click threshold. */
  const moveDrag = (event: PointerEvent, session: PanDrag): boolean => {
    const { layout } = view;
    const point = scenePointOutside(event);
    if (layout === null || point === null) {
      return false;
    }
    const dx = point.x - session.start.x;
    const dy = point.y - session.start.y;
    if (!session.active) {
      if (Math.hypot(dx, dy) < SCENE_CAMERA_PAN_DRAG_THRESHOLD_PX) {
        return false;
      }
      session.active = true;
      view.beginPan();
    }
    view.camera = panSceneCameraBySceneDelta({
      camera: session.origin,
      deltaSceneX: dx,
      deltaSceneY: dy,
      widthPx: layout.scene.width,
      heightPx: layout.scene.height,
      verticalExtent: view.verticalExtent,
    });
    showPanningCursor();
    return true;
  };

  const onPointerDown = (event: PointerEvent): void => {
    const start = event.button === 0 ? scenePoint(event) : null;
    if (start === null) {
      return;
    }
    drag = { pointerId: event.pointerId, start, origin: view.camera, active: false };
    // Untrusted/synthetic PointerEvents throw on setPointerCapture and can
    // immediately fire lostpointercapture, aborting the drag session.
    if (event.isTrusted) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* capture is optional; move/up still pan while the pointer is on canvas */
      }
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (drag !== null && event.pointerId === drag.pointerId && moveDrag(event, drag)) {
      return;
    }
    const point = scenePoint(event);
    showCursor(point);
    view.pointer = drag?.active === true ? null : point;
  };

  const onPointerUp = (event: PointerEvent): void => {
    const isClick = drag !== null && event.pointerId === drag.pointerId && !drag.active;
    const point = scenePoint(event);
    endDrag(event);
    if (!isClick || point === null) {
      return;
    }
    view.select(
      applyTrackableMapObjectClick({
        current: view.selection,
        hits: view.hitTargets,
        pointerX: point.x,
        pointerY: point.y,
        panBecameActive: false,
        available: view.availability,
      }),
    );
  };

  const onPointerLeave = (): void => {
    if (drag?.active === true) {
      return;
    }
    view.pointer = null;
    if (drag === null) {
      showCursor(null);
    }
  };

  const onPointerCancel = (event: PointerEvent): void => {
    endDrag(event);
    view.pointer = null;
  };

  const onWheel = (event: WheelEvent): void => {
    const { layout, camera: prev } = view;
    const point = scenePoint(event);
    if (layout === null || point === null) {
      return;
    }
    event.preventDefault();
    const next = zoomSceneCameraAboutScenePoint({
      camera: prev,
      nextScale: sceneCameraFromWheelDelta(prev.scale, wheelDeltaYToPixels(event)),
      sceneX: point.x,
      sceneY: point.y,
      widthPx: layout.scene.width,
      heightPx: layout.scene.height,
      verticalExtent: view.verticalExtent,
    });
    view.camera = next;
    if (
      Math.abs(next.scale - prev.scale) > 1e-12 ||
      Math.abs(next.centerU - prev.centerU) > 1e-12 ||
      Math.abs(next.centerV - prev.centerV) > 1e-12
    ) {
      view.coverPolicy = sceneCameraCoverPolicyAfterManualZoom(view.coverPolicy);
    }
    view.reportCamera();
  };

  const listening = new AbortController();
  const { signal } = listening;
  canvas.addEventListener("pointerdown", onPointerDown, { signal });
  canvas.addEventListener("pointermove", onPointerMove, { signal });
  canvas.addEventListener("pointerup", onPointerUp, { signal });
  canvas.addEventListener("pointerleave", onPointerLeave, { signal });
  canvas.addEventListener("pointercancel", onPointerCancel, { signal });
  canvas.addEventListener("lostpointercapture", endDrag, { signal });
  canvas.addEventListener("wheel", onWheel, { passive: false, signal });
  return () => {
    listening.abort();
    view.panning = false;
    view.pointer = null;
  };
}
