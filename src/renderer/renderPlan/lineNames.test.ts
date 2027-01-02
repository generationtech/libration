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

import { describe, expect, it } from "vitest";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { type NamedLine, placeLineNames } from "./lineNames";
import { type MapOverlay, openMapOverlay } from "./mapOverlay";

const W = 1800;
const H = 900;
const SIZE = 14;
const overlay = openMapOverlay({
  viewportWidthPx: W,
  viewportHeightPx: H,
  camera: IDENTITY_SCENE_CAMERA,
  layerOpacity: 1,
  payload: { presentation: {} },
}) as MapOverlay;
const line = (points: number[], more: Partial<NamedLine> = {}): NamedLine => ({
  name: "Sunrise",
  points: Float64Array.from(points),
  side: "right",
  nearLatDeg: 0,
  ...more,
});

describe("names beside lines", () => {
  it("stand on the side asked for, at the height asked for", () => {
    // South along the prime meridian: west is to the right.
    const south = [0, 60, 0, -60];
    const [right] = placeLineNames([line(south, { nearLatDeg: 20 })], overlay, SIZE, []);
    expect(right!.x).toBeLessThan(900);
    expect(right!.x).toBeGreaterThan(900 - 1.2 * SIZE);
    expect(right!.y).toBeCloseTo(350, 3);
    expect(Math.abs(right!.rotationRad)).toBeCloseTo(Math.PI / 2, 6);
    const [left] = placeLineNames([line(south, { side: "left" })], overlay, SIZE, []);
    expect(left!.x).toBeGreaterThan(900);
  });

  it("are never upside down", () => {
    for (const points of [
      [0, 0, 60, 30],
      [60, 30, 0, 0],
      [0, 30, 60, 0],
      [60, 0, 0, 30],
      [0, 60, 0, -60],
      [0, -60, 0, 60],
    ]) {
      const [name] = placeLineNames([line(points)], overlay, SIZE, []);
      expect(name!.rotationRad).toBeGreaterThanOrEqual(-Math.PI / 2);
      expect(name!.rotationRad).toBeLessThan(Math.PI / 2);
    }
  });

  it("move along the line to where there is room", () => {
    const south = line([0, 60, 0, -60]);
    const taken = [{ left: 860, right: 940, top: 400, bottom: 500 }];
    const [name] = placeLineNames([south], overlay, SIZE, taken);
    expect(Math.abs(name!.y - 450)).toBeGreaterThan(50);
    expect(taken.length).toBeGreaterThan(1);
  });

  it("do not stand on another line", () => {
    const south = line([0, 60, 0, -60]);
    const across = line([-20, 0, 20, 0], { name: "" });
    const names = placeLineNames([south, across], overlay, SIZE, []);
    expect(names).toHaveLength(1);
    expect(Math.abs(names[0]!.y - 450)).toBeGreaterThan(SIZE);
  });

  it("are left out where the line is too short, or out of view", () => {
    expect(placeLineNames([line([0, 1, 0, -1])], overlay, SIZE, [])).toEqual([]);
    expect(placeLineNames([line([-180, 60, -180, -60])], overlay, SIZE, [])).toEqual([]);
  });
});
