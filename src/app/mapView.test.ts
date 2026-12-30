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
import { formatMapViewState, parseMapViewState } from "./mapViewState";

function setup(start?: string) {
  const listener = { onSelection: vi.fn(), onCameraAtDefault: vi.fn() };
  const state = start === undefined ? undefined : (parseMapViewState(start) ?? undefined);
  return { view: new MapView(listener, state), listener };
}

const noIss = { moon: true, sun: true, iss: false };
const withIss = { moon: true, sun: true, iss: true };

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

  it("starts where it was left, once the tracked object has a position", () => {
    const start = "track=moon&zoom=3&at=20,-15";
    const { view, listener } = setup(start);
    expect(view.camera.scale).toBe(1);
    expect(formatMapViewState(view.state)).toBe(start);
    view.setAvailability(noIss);
    view.follow({ lonDeg: 40, latDeg: 10 });
    expect(view.camera.scale).toBe(3);
    expect(formatMapViewState(view.state)).toBe(start);
    expect(listener.onCameraAtDefault).toHaveBeenLastCalledWith(false);
  });

  it("keeps a restored view on Earth within the map", () => {
    const { view } = setup("zoom=2&at=89,0");
    expect(view.camera.centerV).toBe(0.25);
  });

  it("waits for a restored object that is expected, and only the first time", () => {
    const { view } = setup("track=iss&zoom=3");
    view.setAvailability(noIss, withIss);
    view.follow(null);
    expect(view.selection.target).toBe("iss");
    expect(view.camera.scale).toBe(1);
    view.setAvailability(withIss, withIss);
    view.follow({ lonDeg: 40, latDeg: 10 });
    expect(view.camera.scale).toBe(3);
    view.setAvailability(noIss, withIss);
    expect(view.selection.target).toBeNull();
  });

  it("keeps the tracked object through other times and back", () => {
    const { view } = setup("track=iss&zoom=3");
    view.setAvailability(withIss, withIss);
    view.setAvailability(noIss, withIss, true);
    view.setAvailability(withIss, withIss, true);
    view.setAvailability(noIss, withIss);
    expect(view.selection.target).toBe("iss");
    view.setAvailability(withIss, withIss);
    view.setAvailability(noIss, withIss);
    expect(view.selection.target).toBeNull();
  });

  it("does not wait for a restored object that is not coming", () => {
    const { view, listener } = setup("track=iss&zoom=3");
    view.setAvailability(noIss, noIss);
    view.follow(null);
    expect(view.selection.target).toBeNull();
    expect(listener.onSelection).toHaveBeenCalledTimes(1);
    expect(formatMapViewState(view.state)).toBe("");
  });

  it("lets the user move the map while it waits", () => {
    const { view } = setup("track=iss&zoom=3");
    view.beginPan();
    view.panning = false;
    view.reportCamera();
    view.setAvailability(withIss, withIss);
    view.follow({ lonDeg: 40, latDeg: 0 });
    expect(view.selection.target).toBe("iss");
    expect(view.camera.scale).toBe(1);
  });
});
