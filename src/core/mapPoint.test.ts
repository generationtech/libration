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
import { describeMapPoint, mapPointAtScenePoint, scenePointOfMapPoint } from "./mapPoint";
import { IDENTITY_SCENE_CAMERA } from "./sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  anchoredSceneReferenceFrame,
} from "./sceneReferenceFrame";
import { subsolarPoint } from "./subsolarPoint";

const size = { widthPx: 1440, heightPx: 720 };
const whole = { ...size, camera: IDENTITY_SCENE_CAMERA, frame: EARTH_FIXED_SCENE_REFERENCE_FRAME };
const moonLocked = anchoredSceneReferenceFrame({
  target: "moon",
  lockMode: "position",
  continuousAnchorLonDeg: 170,
  anchorLatDeg: 20,
});

describe("mapPointAtScenePoint", () => {
  it("finds the same place again in any view", () => {
    for (const view of [
      whole,
      { ...whole, camera: { scale: 5, centerU: 1.05, centerV: 0.3 } },
      { ...whole, camera: { scale: 1.3, centerU: 0.4, centerV: 0.5 }, frame: moonLocked },
    ]) {
      const point = mapPointAtScenePoint({ x: 1000, y: 300 }, view)!;
      const at = scenePointOfMapPoint(point, view)!;
      expect(at.x).toBeCloseTo(1000);
      expect(at.y).toBeCloseTo(300);
    }
  });

  it("finds nothing beyond a pole", () => {
    expect(mapPointAtScenePoint({ x: 700, y: 5 }, { ...whole, frame: moonLocked })).toBeNull();
    expect(mapPointAtScenePoint({ x: 700, y: 719 }, { ...whole, frame: moonLocked })).not.toBeNull();
  });

  it("gives more decimals where the map is large enough for them", () => {
    expect(mapPointAtScenePoint({ x: 9, y: 9 }, whole)?.decimals).toBe(1);
    const near = { ...whole, camera: { scale: 8, centerU: 0.5, centerV: 0.5 } };
    expect(mapPointAtScenePoint({ x: 9, y: 9 }, near)?.decimals).toBe(2);
  });
});

describe("scenePointOfMapPoint", () => {
  it("is null while the place is out of view", () => {
    const view = { ...whole, camera: { scale: 4, centerU: 0.5, centerV: 0.5 } };
    expect(scenePointOfMapPoint({ lonDeg: 0, latDeg: 0, decimals: 1 }, view)).not.toBeNull();
    expect(scenePointOfMapPoint({ lonDeg: 90, latDeg: 0, decimals: 1 }, view)).toBeNull();
    expect(scenePointOfMapPoint({ lonDeg: 0, latDeg: 60, decimals: 1 }, view)).toBeNull();
  });
});

describe("describeMapPoint", () => {
  const at = Date.parse("2030-06-15T12:00:00Z");
  const position = (lonDeg: number, latDeg: number) =>
    describeMapPoint({ lonDeg, latDeg, decimals: 1 }, at, false).position;

  it("names hemispheres, except on their borders", () => {
    expect(position(-118.24, 34.05)).toBe("34.0° N, 118.2° W");
    expect(position(151.2, -33.86)).toBe("33.9° S, 151.2° E");
    expect(position(0.01, -0.02)).toBe("0.0°, 0.0°");
    expect(position(-179.99, 5)).toBe("5.0° N, 180.0°");
  });

  it("has noon under the Sun and midnight opposite it", () => {
    const sunLon = subsolarPoint(at).lonDeg + 0.01;
    const time = (lonDeg: number, hour12: boolean) =>
      describeMapPoint({ lonDeg, latDeg: 0, decimals: 1 }, at, hour12).solarTime;
    expect(time(sunLon, false)).toBe("12:00");
    expect(time(sunLon + 45, false)).toBe("15:00");
    expect(time(sunLon + 45, true)).toMatch(/^3:00\sPM$/);
    expect(time(sunLon + 180, false)).toBe("00:00");
  });
});
