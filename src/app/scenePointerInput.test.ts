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

/** @vitest-environment happy-dom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDENTITY_SCENE_CAMERA } from "../core/sceneCamera";
import { MapView } from "./mapView";
import { attachScenePointerInput } from "./scenePointerInput";

/** A 1000x600 canvas whose scene starts below a 100 px top band. */
function setup() {
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 600);
  const onSelection = vi.fn();
  const onCameraAtDefault = vi.fn();
  const view = new MapView({ onSelection, onCameraAtDefault });
  view.layout = {
    canvasCssWidth: 1000,
    canvasCssHeight: 600,
    scene: { x: 0, y: 100, width: 1000, height: 500 },
  };
  view.hitTargets = [{ target: "sun", sceneX: 300, sceneY: 200, hitRadiusPx: 12 }];
  const stop = attachScenePointerInput(canvas, view);
  const pointer = (type: string, clientX: number, clientY: number, pointerId = 1): void => {
    canvas.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId, button: 0 }));
  };
  // happy-dom's WheelEvent has no pointer position, so a MouseEvent stands in for it.
  const wheel = (clientX: number, clientY: number, deltaY: number): Event => {
    const event = Object.assign(new MouseEvent("wheel", { clientX, clientY, cancelable: true }), {
      deltaY,
      deltaMode: 0,
    });
    canvas.dispatchEvent(event);
    return event;
  };
  return { canvas, view, onSelection, onCameraAtDefault, stop, pointer, wheel };
}

describe("attachScenePointerInput", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });
  afterEach(() => t.stop());

  it("tracks the object under a click, and reads the place under a click on open map", () => {
    t.pointer("pointerdown", 600, 400);
    t.pointer("pointerup", 600, 400);
    expect(t.onSelection).not.toHaveBeenCalled();
    const place = t.view.clickedPlace;
    expect(place?.lonDeg).toBeCloseTo(36);
    expect(place?.latDeg).toBeCloseTo(-18);

    t.pointer("pointerdown", 300, 300);
    t.pointer("pointerup", 302, 300);
    expect(t.view.selection.target).toBe("sun");
    expect(t.onSelection).toHaveBeenCalledTimes(1);
    expect(t.view.camera).toEqual(IDENTITY_SCENE_CAMERA);
    expect(t.view.clickedPlace).toBe(place);
  });

  it("pans instead of selecting once the pointer passes the threshold", () => {
    t.wheel(500, 350, -600);
    const zoomed = t.view.camera;
    t.pointer("pointermove", 300, 300);
    expect(t.view.pointer).toEqual({ x: 300, y: 200 });

    t.pointer("pointerdown", 300, 300);
    t.pointer("pointermove", 340, 300);
    expect(t.view.panning).toBe(true);
    expect(t.view.pointer).toBeNull();
    expect(t.canvas.style.cursor).toBe("grabbing");
    expect(t.view.camera.scale).toBe(zoomed.scale);
    expect(t.view.camera.centerU).toBeLessThan(zoomed.centerU);

    t.pointer("pointerup", 340, 300);
    expect(t.view.panning).toBe(false);
    expect(t.onSelection).not.toHaveBeenCalled();
    expect(t.view.pointer).toEqual({ x: 340, y: 200 });
    expect(t.view.clickedPlace).toBeNull();
    expect(t.onCameraAtDefault).toHaveBeenLastCalledWith(false);
  });

  it("keeps panning over the top band, and ignores a second pointer", () => {
    t.wheel(500, 350, -600);
    t.pointer("pointerdown", 500, 300);
    t.pointer("pointermove", 500, 250);
    const before = t.view.camera;
    t.pointer("pointermove", 900, 500, 2);
    t.pointer("pointerup", 900, 500, 2);
    expect(t.view.camera).toEqual(before);
    t.pointer("pointermove", 500, 20);
    expect(t.view.camera.centerV).not.toBe(before.centerV);
    expect(t.view.panning).toBe(true);
  });

  it("zooms about two fingers, carries the map with them, and never selects", () => {
    // Both fingers land on tracked-object ground: a pinch must not become a click.
    t.pointer("pointerdown", 300, 300, 1);
    t.pointer("pointerdown", 500, 300, 2);
    t.pointer("pointermove", 200, 300, 1);
    t.pointer("pointermove", 600, 300, 2);
    expect(t.view.panning).toBe(true);
    expect(t.view.camera.scale).toBeCloseTo(2);
    // The spot midway between the fingers, 400 px across the scene, has not moved.
    expect(t.view.camera.centerU).toBeCloseTo(0.4 + 0.1 / 2);

    t.pointer("pointermove", 300, 300, 1);
    t.pointer("pointermove", 700, 300, 2);
    expect(t.view.camera.scale).toBeCloseTo(2);
    expect(t.view.camera.centerU).toBeCloseTo(0.4);

    t.pointer("pointerup", 700, 300, 2);
    const afterPinch = t.view.camera;
    t.pointer("pointermove", 400, 300, 1);
    expect(t.view.camera.scale).toBe(afterPinch.scale);
    expect(t.view.camera.centerU).toBeCloseTo(afterPinch.centerU - 0.05);
    expect(t.onCameraAtDefault).toHaveBeenLastCalledWith(false);

    t.pointer("pointerup", 300, 300, 1);
    expect(t.view.panning).toBe(false);
    expect(t.onSelection).not.toHaveBeenCalled();
  });

  it("ignores a third finger and stops at the zoom limits", () => {
    t.pointer("pointerdown", 450, 300, 1);
    t.pointer("pointerdown", 550, 300, 2);
    t.pointer("pointerdown", 700, 400, 3);
    t.pointer("pointermove", 900, 500, 3);
    expect(t.view.camera).toEqual(IDENTITY_SCENE_CAMERA);
    t.pointer("pointermove", 0, 300, 1);
    t.pointer("pointermove", 1000, 300, 2);
    expect(t.view.camera.scale).toBe(8);
    t.pointer("pointermove", 480, 300, 1);
    t.pointer("pointermove", 520, 300, 2);
    expect(t.view.camera.scale).toBe(1);
  });

  it("takes over from the automatic scale of a position-locked map", () => {
    t.view.select({ target: "sun", rememberedMode: "position" });
    t.view.follow({ lonDeg: 0, latDeg: 23 });
    t.pointer("pointerdown", 400, 300, 1);
    t.pointer("pointerdown", 600, 300, 2);
    t.pointer("pointermove", 800, 300, 2);
    const { scale } = t.view.camera;
    t.pointer("pointerup", 800, 300, 2);
    t.pointer("pointerup", 400, 300, 1);
    t.view.follow({ lonDeg: 0, latDeg: 10 });
    expect(t.view.camera.scale).toBe(scale);
  });

  it("shows what a click would do", () => {
    t.pointer("pointermove", 300, 300);
    expect(t.canvas.style.cursor).toBe("pointer");
    t.pointer("pointermove", 600, 400);
    expect(t.canvas.style.cursor).toBe("grab");
    t.pointer("pointermove", 600, 50);
    expect(t.canvas.style.cursor).toBe("");
    t.pointer("pointermove", 600, 400);
    t.pointer("pointerleave", 600, 400);
    expect(t.canvas.style.cursor).toBe("");
    expect(t.view.pointer).toBeNull();
  });

  it("zooms about the pointer over the scene and leaves other wheel events alone", () => {
    expect(t.wheel(500, 50, -600).defaultPrevented).toBe(false);
    expect(t.view.camera).toEqual(IDENTITY_SCENE_CAMERA);
    expect(t.wheel(500, 350, -600).defaultPrevented).toBe(true);
    expect(t.view.camera.scale).toBeGreaterThan(1);
    expect(t.onCameraAtDefault).toHaveBeenLastCalledWith(false);

    t.view.resetCamera();
    expect(t.view.camera).toEqual(IDENTITY_SCENE_CAMERA);
    expect(t.onCameraAtDefault).toHaveBeenLastCalledWith(true);
  });

  it("does nothing before the first frame or after it stops", () => {
    const { layout } = t.view;
    t.view.layout = null;
    t.wheel(500, 350, -600);
    t.pointer("pointermove", 300, 300);
    expect(t.view.pointer).toBeNull();
    t.view.layout = layout;

    t.stop();
    t.wheel(500, 350, -600);
    t.pointer("pointermove", 300, 300);
    expect(t.view.camera).toEqual(IDENTITY_SCENE_CAMERA);
    expect(t.view.pointer).toBeNull();
  });
});
