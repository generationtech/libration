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
import { createMapLine } from "../../core/mapLine";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../../core/sceneReferenceFrame";
import type { MapAreaLabel } from "../../layers/timeZonesPayload";
import { createMapInk, mapCreditItem, placeAreaLabels } from "./mapItems";
import { addMapLineMarks, createMapScreen } from "./mapPaths";

const [W, H] = [1800, 900];
const SCREEN = createMapScreen(W, H, IDENTITY_SCENE_CAMERA, EARTH_FIXED_SCENE_REFERENCE_FRAME);
const label = (lonDeg: number, latDeg: number, text: string, more: Partial<MapAreaLabel> = {}) => ({
  lonDeg,
  latDeg,
  text,
  radiusDeg: 10,
  atSea: false,
  ...more,
});
describe("placeAreaLabels", () => {
  const place = (labels: MapAreaLabel[]) =>
    placeAreaLabels(labels, SCREEN, W, H, 13).map(({ text, x, y }) => [text, x, y]);

  it("leaves out labels wider than their area", () => {
    expect(place([label(0, 0, "+5:30", { radiusDeg: 1 }), label(0, 0, "+5:30")])).toHaveLength(1);
  });

  it("gives way to labels before it, and does not repeat a clock nearby", () => {
    expect(place([label(0, 0, "+1"), label(1, 0, "+2"), label(20, 0, "+1"), label(40, 0, "+1")])).toEqual([
      ["+1", 900, 450],
      ["+1", 1100, 450],
    ]);
  });

  it("writes a band at sea once, whatever land nearby says", () => {
    const sea = { atSea: true };
    expect(
      place([label(0, -40, "+1"), label(0, -55, "+1", sea), label(0, 20, "+1", sea)]),
    ).toEqual([
      ["+1", 900, 650],
      ["+1", 900, 725],
    ]);
  });
});

describe("mapCreditItem", () => {
  it("puts each row under the one before", () => {
    const style = { ink: createMapInk("#ffffff", 1), labelSizePx: 13, opacity: 1 };
    const [first, second] = [0, 1].map((row) => mapCreditItem("Credit", W, { ...style, row }));
    expect(second!.x).toBe(first!.x);
    expect(second!.y - first!.y).toBeGreaterThan(13 * 0.8);
  });
});

describe("addMapLineMarks", () => {
  const marks = (lonLat: number[]) => {
    const found: number[][] = [];
    const line = createMapLine(Float32Array.from(lonLat));
    addMapLineMarks([line], SCREEN, { widthPx: W, heightPx: H, gapPx: 20 }, ({ x, y, dx, dy }) =>
      found.push([x, y, dx, dy].map(Math.round)),
    );
    return found;
  };

  it("spaces marks evenly along a line, round its corners", () => {
    expect(marks([0, 0, 6, 0, 6, -6])).toEqual([
      [910, 450, 1, 0],
      [930, 450, 1, 0],
      [930, 470, 0, 1],
    ]);
  });

  it("marks every copy in view, and leaves out lines too short for a mark", () => {
    expect(marks([178, 0, 182, 0])).toEqual([
      [0, 450, 1, 0],
      [1800, 450, 1, 0],
    ]);
    expect(marks([0, 0, 1, 0])).toEqual([]);
  });
});
