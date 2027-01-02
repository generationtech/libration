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
import type { ColorMapGrid } from "./colorMaps";
import type { SeaGrid } from "./seaInColor";
import type { Fire } from "./wildfires";
import { aircraftRow, snapshotOf } from "./liveAircraft.testSupport";
import { describeMapPoint, mapPointAtScenePoint, scenePointOfMapPoint } from "./mapPoint";
import { IDENTITY_SCENE_CAMERA } from "./sceneCamera";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  anchoredSceneReferenceFrame,
} from "./sceneReferenceFrame";
import { subsolarPoint } from "./subsolarPoint";
import type { TimeZoneGrid } from "./timeZoneGrid";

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
    expect(scenePointOfMapPoint({ lonDeg: 0, latDeg: 0, decimals: 1, withinDeg: 0.5 }, view)).not.toBeNull();
    expect(scenePointOfMapPoint({ lonDeg: 90, latDeg: 0, decimals: 1, withinDeg: 0.5 }, view)).toBeNull();
    expect(scenePointOfMapPoint({ lonDeg: 0, latDeg: 60, decimals: 1, withinDeg: 0.5 }, view)).toBeNull();
  });
});

describe("describeMapPoint", () => {
  const at = Date.parse("2030-06-15T12:00:00Z");
  const position = (lonDeg: number, latDeg: number) =>
    describeMapPoint({ lonDeg, latDeg, decimals: 1, withinDeg: 0.5 }, at, false, null).position;

  it("names hemispheres, except on their borders", () => {
    expect(position(-118.24, 34.05)).toBe("34.0° N, 118.2° W");
    expect(position(151.2, -33.86)).toBe("33.9° S, 151.2° E");
    expect(position(0.01, -0.02)).toBe("0.0°, 0.0°");
    expect(position(-179.99, 5)).toBe("5.0° N, 180.0°");
  });

  it("has noon under the Sun and midnight opposite it", () => {
    const sunLon = subsolarPoint(at).lonDeg + 0.01;
    const time = (lonDeg: number, hour12: boolean) =>
      describeMapPoint({ lonDeg, latDeg: 0, decimals: 1, withinDeg: 0.5 }, at, hour12, null).solarTime;
    expect(time(sunLon, false)).toBe("12:00");
    expect(time(sunLon + 45, false)).toBe("15:00");
    expect(time(sunLon + 45, true)).toMatch(/^3:00\sPM$/);
    expect(time(sunLon + 180, false)).toBe("00:00");
  });
});

describe("the clock at a place", () => {
  /** One row of cells: zones by longitude, 90 degrees each. */
  const timeZones = (areas: string[][]): TimeZoneGrid => ({
    release: "test",
    rows: 2,
    areas,
    rowStarts: Uint32Array.from([0, 4, 8]),
    columns: Uint16Array.from([0, 1, 2, 3, 0, 1, 2, 3]),
    areaOfRun: Uint16Array.from([0, 1, 2, 3, 0, 1, 2, 3]),
  });
  const grid = timeZones([
    [],
    ["America/Argentina/Buenos_Aires"],
    ["Asia/Shanghai", "Asia/Urumqi"],
    ["Asia/Hebron", "Asia/Jerusalem"],
  ]);
  const clocks = (lonDeg: number, utcMs: number, latDeg = 10) =>
    describeMapPoint({ lonDeg, latDeg, decimals: 1, withinDeg: 0.5 }, utcMs, false, grid).clocks;
  const winter = Date.UTC(2026, 0, 15, 22, 30);

  it("is named after its zone, on the weekday it is there", () => {
    expect(clocks(-45, winter)).toEqual([
      { time: "Thu 19:30", zone: "Buenos Aires time, UTC−3" },
    ]);
  });

  it("is given twice where two zones claim the place and disagree", () => {
    expect(clocks(45, winter)).toEqual([
      { time: "Fri 06:30", zone: "Shanghai time, UTC+8" },
      { time: "Fri 04:30", zone: "Urumqi time, UTC+6" },
    ]);
  });

  it("is given once while they agree", () => {
    expect(clocks(135, winter)).toEqual([
      { time: "Fri 00:30", zone: "Hebron or Jerusalem time, UTC+2" },
    ]);
  });

  it("follows the longitude at sea, and is not guessed on Antarctic ice", () => {
    expect(clocks(-100, winter)).toEqual([{ time: "Thu 15:30", zone: "At sea, UTC−7" }]);
    expect(clocks(-100, winter, -75)).toEqual([]);
  });

  it("keeps the date of the islands around it at sea", () => {
    expect(clocks(-155, winter, 0)).toEqual([{ time: "Fri 12:30", zone: "At sea, UTC+14" }]);
  });

  it("is not given before the zones are known", () => {
    const point = { lonDeg: 0, latDeg: 0, decimals: 1, withinDeg: 0.5 };
    expect(describeMapPoint(point, winter, false, null).clocks).toEqual([]);
  });
});

describe("the city of a clicked place", () => {
  const places = [
    { name: "Paris", lonDeg: 2.35, latDeg: 48.86, isCapital: true, minZoom: 2 },
    { name: "Lyon", lonDeg: 4.83, latDeg: 45.77, isCapital: false, minZoom: 4 },
    { name: "Versailles", lonDeg: 2.13, latDeg: 48.8, isCapital: false, minZoom: 7 },
  ];
  const at = (lonDeg: number, latDeg: number, withinDeg: number) =>
    describeMapPoint({ lonDeg, latDeg, decimals: 1, withinDeg }, 0, false, null, places);

  it("is the greatest within reach of the click, and gives the pin its name and place", () => {
    const { city, pin } = at(2.15, 48.8, 0.5);
    expect(city).toBe("Paris");
    expect(pin).toEqual({ label: "Paris", lonDeg: 2.35, latDeg: 48.86 });
    expect(at(2.15, 48.8, 0.02).city).toBe("Versailles");
  });

  it("is the nearest, with how far and which way, when none is within reach", () => {
    const { city, pin } = at(4.3, 45.77, 0.02);
    expect(city).toBe("41 km west of Lyon");
    expect(pin).toEqual({ label: "45.8° N, 4.3° E", lonDeg: 4.3, latDeg: 45.77 });
    expect(at(4.83, 47, 0.02).city).toBe("140 km north of Lyon");
  });

  it("is not given far from any, or while the cities are not loaded", () => {
    expect(at(-30, 45, 0.5).city).toBeNull();
    expect(
      describeMapPoint({ lonDeg: 2, latDeg: 48, decimals: 1, withinDeg: 1 }, 0, false, null).city,
    ).toBeNull();
  });
});

describe("an aircraft at the clicked place", () => {
  it("is named with how it flies", () => {
    const point = { lonDeg: 0, latDeg: 0, decimals: 1, withinDeg: 0.5 };
    const aircraft = snapshotOf(aircraftRow()).aircraft[0]!;
    const describe = (of: typeof aircraft | null) =>
      describeMapPoint(point, 0, false, null, [], null, of).aircraft;
    expect(describe(aircraft)?.name).toBe("LH 401, Lufthansa");
    expect(describe(null)).toBeNull();
  });
});

describe("a volcano at the clicked place", () => {
  const volcano = {
    name: "Etna",
    lonDeg: 15,
    latDeg: 37.73,
    text: { name: "Etna, listed as erupting since 25 Oct 2026", details: [], links: [] },
  };
  const click = { lonDeg: 15.8, latDeg: 38.2, decimals: 1, withinDeg: 0.5 };

  it("is told, and the pin goes on the volcano", () => {
    const text = describeMapPoint(click, 0, false, null, [], volcano);
    expect(text.volcano).toBe(volcano.text);
    expect(text.pin).toEqual({ label: "Etna", lonDeg: 15, latDeg: 37.73 });
  });

  it("is none where none is drawn", () => {
    const text = describeMapPoint(click, 0, false, null);
    expect(text.volcano).toBeNull();
    expect(text.pin.lonDeg).toBe(15.8);
  });
});

describe("the sea at the clicked place", () => {
  it("is told by the layers that are drawn, and is null without them", () => {
    const ice: SeaGrid = { kind: "seaIce", width: 1, height: 1, steps: Uint8Array.of(81) };
    const click = { lonDeg: 0, latDeg: 80, decimals: 1, withinDeg: 0.5 };
    const textWith = (grids: readonly SeaGrid[]) =>
      describeMapPoint(click, 0, false, null, [], null, null, null, null, null, null, grids).sea;
    expect(textWith([ice])).toEqual({ name: "Sea", details: ["Ice covers 80% of the sea here"] });
    expect(textWith([])).toBeNull();
  });
});

describe("the weather at the clicked place", () => {
  it("is told as it is given, and is empty without a layer of it", () => {
    const click = { lonDeg: 0, latDeg: 50, decimals: 1, withinDeg: 0.5 };
    const textWith = (...lines: string[]) =>
      describeMapPoint(click, 0, false, null, [], null, null, null, null, null, null, [], null, lines)
        .weather;
    expect(textWith("Air 4 °C (39 °F)")).toEqual(["Air 4 °C (39 °F)"]);
    expect(textWith()).toEqual([]);
  });
});

describe("dry land at the clicked place", () => {
  it("is told beside the sea, by the layers that are drawn", () => {
    const at = (kind: "fireDanger" | "drought" | "seaIce", step: number) =>
      ({ kind, width: 1, height: 1, steps: Uint8Array.of(step + 1) }) as ColorMapGrid;
    const click = { lonDeg: 20, latDeg: -15, decimals: 1, withinDeg: 0.5 };
    const textWith = (...grids: ColorMapGrid[]) =>
      describeMapPoint(click, 0, false, null, [], null, null, null, null, null, null, grids);
    const text = textWith(at("drought", 2), at("fireDanger", 4), at("seaIce", 50));
    expect(text.landRisks).toEqual([
      "High risk that drought harms crops",
      "Extreme fire danger",
    ]);
    expect(text.sea?.details).toHaveLength(1);
    expect(textWith().landRisks).toEqual([]);
  });
});

describe("a fire at the clicked place", () => {
  const fire: Fire = { lonDeg: 15.2, latDeg: 38, powerMw: 640, seenMs: Date.UTC(2026, 9, 25, 9, 5) };

  it("is described, but the pin stays where the click was, as a fire does not last", () => {
    const click = { lonDeg: 15, latDeg: 38, decimals: 1, withinDeg: 0.5 };
    const text = describeMapPoint(click, 0, false, null, [], null, null, null, fire);
    expect(text.fire).toEqual({
      name: "Fire or other heat, 640 MW",
      seen: "Seen 25 Oct, 09:05 UTC",
    });
    expect(text.pin).toMatchObject({ lonDeg: 15, latDeg: 38 });
  });
});

describe("a satellite over the clicked place", () => {
  it("is described, but the pin stays where the click was, as it flies on", () => {
    const click = { lonDeg: 15, latDeg: 38, decimals: 1, withinDeg: 0.5 };
    const satellite = { name: "Hubble", details: ["480 km up"] };
    const text = describeMapPoint(click, 0, false, null, [], null, null, null, null, null, satellite);
    expect(text.satellite).toEqual(satellite);
    expect(text.pin).toMatchObject({ lonDeg: 15, latDeg: 38 });
  });
});
