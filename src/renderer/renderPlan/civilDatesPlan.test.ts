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
import { normalizeCivilDatesPresentation } from "../../core/civilDatesPresentation";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../../core/sceneReferenceFrame";
import type { TimeZoneMapLine } from "../../core/timeZoneMap";
import type { MapOutline } from "../../core/timeZoneMapOutline";
import type { CivilDatesPayload } from "../../layers/civilDatesPayload";
import { buildCivilDatesRenderPlan, crossingsAt, placeDateNames } from "./civilDatesPlan";
import { createMapScreen } from "./timeZoneMapPaths";

const [W, H] = [1800, 900];
const screen = createMapScreen(W, H, IDENTITY_SCENE_CAMERA, EARTH_FIXED_SCENE_REFERENCE_FRAME);
const line = (left: number, right: number, ...points: number[]): TimeZoneMapLine => {
  const [lons, lats] = [0, 1].map((k) => points.filter((_, i) => i % 2 === k)) as [number[], number[]];
  return {
    left,
    right,
    lonLat: [0, 1, 2].map(() => Float32Array.from(points)),
    bounds: {
      west: Math.min(...lons),
      east: Math.max(...lons),
      north: Math.max(...lats),
      south: Math.min(...lats),
    },
  };
};
const build = (more: Partial<CivilDatesPayload>) =>
  buildCivilDatesRenderPlan({
    viewportWidthPx: W,
    viewportHeightPx: H,
    layerOpacity: 1,
    payload: {
      kind: "civilDates",
      dateLine: [],
      midnight: [],
      tinted: [],
      dateNames: [],
      credit: null,
      presentation: normalizeCivilDatesPresentation(undefined),
      ...more,
    },
  }).items;

describe("crossingsAt", () => {
  it("knows which area is on which side, whichever way a line goes", () => {
    const lines = [line(1, 0, 10, 40, 10, -40), line(2, 3, 50, -40, 50, 40)];
    expect(crossingsAt(lines, screen, W, 450)).toEqual([
      { x: 950, west: 0, east: 1 },
      { x: 1150, west: 2, east: 3 },
    ]);
  });

  it("finds none above or below a line", () => {
    expect(crossingsAt([line(1, 0, 10, 40, 10, 20)], screen, W, 450)).toEqual([]);
  });
});

describe("placeDateNames", () => {
  const names = ["Wed 15", "Thu 16", ""];
  const place = (...crossings: [number, number, number][]) =>
    placeDateNames(
      crossings.map(([x, west, east]) => ({ x, west, east })),
      names,
      W,
      14,
    ).map(({ text, align }) => `${text} ${align}`);

  it("names both sides of a line", () => {
    expect(place([900, 0, 1])).toEqual(["Wed 15 right", "Thu 16 left"]);
  });

  it("names a strip once when there is no room for two, and not at all when there is none", () => {
    expect(place([900, 0, 1], [980, 1, 0])).toEqual(["Wed 15 right", "Thu 16 left", "Wed 15 left"]);
    expect(place([900, 0, 1], [920, 1, 0])).toEqual(["Wed 15 right", "Wed 15 left"]);
  });

  it("leaves out the edge of the view and places without a date", () => {
    expect(place([20, 0, 1])).toEqual(["Thu 16 left"]);
    expect(place([900, 2, 1])).toEqual(["Thu 16 left"]);
  });
});

describe("dates plan", () => {
  it("draws the date line stronger than midnight", () => {
    const widths = build({
      midnight: [line(0, 1, 0, 40, 0, -40)],
      dateLine: [line(0, 1, 90, 40, 90, -40)],
    }).flatMap((item) => (item.kind === "path2d" && item.strokeWidthPx ? [item.strokeWidthPx] : []));
    expect(widths).toHaveLength(4);
    expect(widths[3]!).toBeGreaterThan(widths[1]!);
  });

  it("fills outlines as one closed path, without repeating the points where lines join", () => {
    const outline: MapOutline = {
      steps: [
        { line: line(0, 1, 0, 0, 0, -45, 90, -45), isReversed: false, shiftDeg: 0 },
        { line: line(1, 0, 0, 0, 90, -45), isReversed: true, shiftDeg: 0 },
      ],
      bounds: { west: 0, east: 90, north: 0, south: -45 },
    };
    const [tint] = build({ tinted: [outline] });
    expect(tint).toMatchObject({
      pathDescriptor: {
        commands: [
          { kind: "moveTo", x: 900, y: 450 },
          { kind: "lineTo", x: 900, y: 675 },
          { kind: "lineTo", x: 1350, y: 675 },
          { kind: "lineTo", x: 900, y: 450 },
          { kind: "closePath" },
        ],
      },
    });
    expect(tint).toHaveProperty("fill");
  });

  it("shows the credit only when it is given one", () => {
    expect(build({})).toEqual([]);
    expect(build({ credit: "Credit" })).toMatchObject([{ kind: "text", text: "Credit" }]);
  });
});
