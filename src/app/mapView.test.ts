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

import { describe, expect, it, vi } from "vitest";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../core/sceneReferenceFrame";
import { MapView } from "./mapView";

function setup() {
  const listener = { onSelection: vi.fn(), onCameraAtDefault: vi.fn() };
  return { view: new MapView(listener), listener };
}

describe("MapView", () => {
  it("follows the selected object and returns to Earth when it has no position", () => {
    const { view } = setup();
    view.select({ target: "moon", rememberedMode: "longitude" });
    view.follow({ lonDeg: 40, latDeg: 10 });
    const followed = view.frame;
    expect(followed).not.toEqual(EARTH_FIXED_SCENE_REFERENCE_FRAME);
    view.follow({ lonDeg: 41, latDeg: 10 });
    expect(view.frame).not.toEqual(followed);
    view.follow(null);
    expect(view.frame).toEqual(EARTH_FIXED_SCENE_REFERENCE_FRAME);
  });

  it("follows across the antimeridian without turning the map around", () => {
    const { view } = setup();
    view.select({ target: "iss", rememberedMode: "longitude" });
    view.follow({ lonDeg: 179, latDeg: 0 });
    view.follow({ lonDeg: -179, latDeg: 0 });
    expect(view.frame).toMatchObject({ continuousAnchorLonDeg: 181 });

    // Another object starts from its own longitude, not from this one's.
    view.select({ target: "moon", rememberedMode: "longitude" });
    view.follow({ lonDeg: -179, latDeg: 0 });
    expect(view.frame).toMatchObject({ continuousAnchorLonDeg: -179 });
  });

  it("drops a selection that can no longer be tracked, and reports only changes", () => {
    const { view, listener } = setup();
    view.select({ target: "iss", rememberedMode: "longitude" });
    expect(listener.onSelection).toHaveBeenCalledTimes(1);
    view.setAvailability({ moon: true, sun: true, iss: true });
    expect(listener.onSelection).toHaveBeenCalledTimes(1);
    view.setAvailability({ moon: true, sun: true, iss: false });
    expect(view.selection.target).toBeNull();
    expect(listener.onSelection).toHaveBeenCalledTimes(2);
  });

  it("scales a position-locked map to cover the scene, except during a drag", () => {
    const { view } = setup();
    view.select({ target: "sun", rememberedMode: "position" });
    view.beginPan();
    view.follow({ lonDeg: 0, latDeg: 23 });
    expect(view.camera.scale).toBe(1);
    view.panning = false;
    view.follow({ lonDeg: 0, latDeg: 23 });
    expect(view.camera.scale).toBeGreaterThan(1);

    const covered = view.camera;
    view.resetCamera();
    expect(view.camera).toEqual(covered);
  });
});
