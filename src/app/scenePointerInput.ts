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

/** Pointer and wheel input on the canvas: pan, pinch, zoom, hover, and click to track or read. */

import {
  SCENE_CAMERA_PAN_DRAG_THRESHOLD_PX,
  panSceneCameraBySceneDelta,
  sceneCameraCoverPolicyAfterManualZoom,
  sceneCameraFromWheelDelta,
  wheelDeltaYToPixels,
  zoomSceneCameraAboutScenePoint,
  type SceneCamera,
} from "../core/sceneCamera";
import { mapPointAtScenePoint } from "../core/mapPoint";
import { applyTrackableMapObjectClick, pickTrackableMapObjectHit } from "../core/trackableMapObjectHit";
import { canvasClientPointToSceneCss } from "../renderer/sceneViewportLayout";
import type { MapView, ScenePoint } from "./mapView";

type PanDrag = {
  pointerId: number;
  start: ScenePoint;
  latest: ScenePoint;
  origin: SceneCamera;
  active: boolean;
};

type Finger = { readonly pointerId: number; at: ScenePoint };

/** Two fingers on the map. The camera is always worked out from where they started. */
type Pinch = {
  fingers: readonly [Finger, Finger];
  startMiddle: ScenePoint;
  startSpan: number;
  origin: SceneCamera;
};

const middle = ([a, b]: Pinch["fingers"]): ScenePoint => ({
  x: (a.at.x + b.at.x) / 2,
  y: (a.at.y + b.at.y) / 2,
});

const span = ([a, b]: Pinch["fingers"]): number =>
  Math.max(1, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y));

/** Starts listening; the returned function stops. */
export function attachScenePointerInput(canvas: HTMLCanvasElement, view: MapView): () => void {
  let drag: PanDrag | null = null;
  let pinch: Pinch | null = null;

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
    session.latest = point;
    const dx = point.x - session.start.x;
    const dy = point.y - session.start.y;
    if (!session.active) {
      if (Math.hypot(dx, dy) < SCENE_CAMERA_PAN_DRAG_THRESHOLD_PX) {
        return false;
      }
      session.active = true;
      view.beginPan();
      session.origin = view.camera;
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

  const startPinch = (first: Finger, second: Finger): void => {
    const fingers = [first, second] as const;
    view.beginPan();
    pinch = {
      fingers,
      startMiddle: middle(fingers),
      startSpan: span(fingers),
      origin: view.camera,
    };
    drag = null;
  };

  /** Keeps the map under both fingers: they spread it, and carry it with them. */
  const movePinch = (event: PointerEvent, session: Pinch): void => {
    const { layout } = view;
    const finger = session.fingers.find(({ pointerId }) => pointerId === event.pointerId);
    const point = scenePointOutside(event);
    if (layout === null || finger === undefined || point === null) {
      return;
    }
    finger.at = point;
    const { origin, startMiddle } = session;
    const size = {
      widthPx: layout.scene.width,
      heightPx: layout.scene.height,
      verticalExtent: view.verticalExtent,
    };
    const zoomed = zoomSceneCameraAboutScenePoint({
      ...size,
      camera: origin,
      nextScale: origin.scale * (span(session.fingers) / session.startSpan),
      sceneX: startMiddle.x,
      sceneY: startMiddle.y,
    });
    const now = middle(session.fingers);
    view.camera = panSceneCameraBySceneDelta({
      ...size,
      camera: zoomed,
      deltaSceneX: now.x - startMiddle.x,
      deltaSceneY: now.y - startMiddle.y,
    });
    if (zoomed.scale !== origin.scale) {
      view.coverPolicy = sceneCameraCoverPolicyAfterManualZoom(view.coverPolicy);
    }
  };

  /** When one finger of a pinch lifts, the other goes on dragging the map. */
  const endPinch = (event: PointerEvent, session: Pinch): void => {
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    const [first, second] = session.fingers;
    if (event.pointerId !== first.pointerId && event.pointerId !== second.pointerId) {
      return;
    }
    const remaining = event.pointerId === first.pointerId ? second : first;
    pinch = null;
    drag = {
      pointerId: remaining.pointerId,
      start: remaining.at,
      latest: remaining.at,
      origin: view.camera,
      active: true,
    };
  };

  const release = (event: PointerEvent): void => {
    if (pinch !== null) {
      endPinch(event, pinch);
    } else {
      endDrag(event);
    }
  };

  const onPointerDown = (event: PointerEvent): void => {
    const start = event.button === 0 ? scenePoint(event) : null;
    if (start === null || pinch !== null) {
      return;
    }
    if (drag !== null && drag.pointerId !== event.pointerId) {
      startPinch(
        { pointerId: drag.pointerId, at: drag.latest },
        { pointerId: event.pointerId, at: start },
      );
    } else {
      drag = {
        pointerId: event.pointerId,
        start,
        latest: start,
        origin: view.camera,
        active: false,
      };
    }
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
    if (pinch !== null) {
      movePinch(event, pinch);
      return;
    }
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
    release(event);
    const { layout } = view;
    if (!isClick || point === null || layout === null) {
      return;
    }
    if (pickTrackableMapObjectHit(view.hitTargets, point.x, point.y) === null) {
      view.clickedPlace = mapPointAtScenePoint(point, {
        widthPx: layout.scene.width,
        heightPx: layout.scene.height,
        camera: view.camera,
        frame: view.frame,
      });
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
    if (pinch !== null || drag?.active === true) {
      return;
    }
    view.pointer = null;
    if (drag === null) {
      showCursor(null);
    }
  };

  const onPointerCancel = (event: PointerEvent): void => {
    release(event);
    view.pointer = null;
  };

  const onWheel = (event: WheelEvent): void => {
    const { layout } = view;
    const point = scenePoint(event);
    if (layout === null || point === null) {
      return;
    }
    event.preventDefault();
    view.takeOver();
    const prev = view.camera;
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
  canvas.addEventListener("lostpointercapture", release, { signal });
  canvas.addEventListener("wheel", onWheel, { passive: false, signal });
  return () => {
    listening.abort();
    view.panning = false;
    view.pointer = null;
  };
}
