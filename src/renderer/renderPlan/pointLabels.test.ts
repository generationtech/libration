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
import { placePointLabels, type LabelBox } from "./pointLabels";

const SIZES = { sizePx: 10, pointRadiusPx: 3, marginPx: 4 };
const place = (points: [number, number, string][], taken: LabelBox[] = []) =>
  placePointLabels(
    points.map(([x, y, text]) => ({ x, y, text })),
    taken,
    SIZES,
  ).map(({ text, align, labelX, labelY }) => [text, align, labelX, labelY]);

describe("point labels", () => {
  it("puts a name to the right of its point", () => {
    expect(place([[100, 100, "Oslo"]])).toEqual([["Oslo", "left", 106.5, 100]]);
  });

  it("goes left, below, then above as places are taken, and gives up after that", () => {
    const right = { left: 104, right: 140, top: 97, bottom: 103 };
    const left = { left: 60, right: 96, top: 97, bottom: 103 };
    const below = { left: 90, right: 110, top: 106, bottom: 120 };
    const above = { left: 90, right: 110, top: 80, bottom: 94 };
    const alignWith = (taken: LabelBox[]) => place([[100, 100, "Oslo"]], taken);
    expect(alignWith([right])).toEqual([["Oslo", "right", 93.5, 100]]);
    expect(alignWith([right, left])).toEqual([["Oslo", "center", 100, 110]]);
    expect(alignWith([right, left, below])).toEqual([["Oslo", "center", 100, 90]]);
    expect(alignWith([right, left, below, above])).toEqual([]);
  });

  it("gives the first of two points in one place the room", () => {
    expect(
      place([
        [100, 100, "First"],
        [102, 101, "Second"],
      ]).map(([text]) => text),
    ).toEqual(["First"]);
  });

  it("does not hide a point whose name had no room behind a name it did not draw", () => {
    const wall = { left: 0, right: 90, top: 0, bottom: 300 };
    const wall2 = { left: 110, right: 300, top: 0, bottom: 300 };
    expect(
      place(
        [
          [100, 100, "A very long name indeed"],
          [100, 102, "B"],
        ],
        [wall, wall2],
      ).map(([text]) => text),
    ).toEqual(["B"]);
  });

  it("chooses the same names wherever the map is moved to", () => {
    const points = Array.from({ length: 60 }, (_, i): [number, number, string] => [
      (i * 97) % 400,
      (i * 41) % 150,
      `Place ${i}`,
    ]);
    const chosenAt = (dx: number, dy: number) =>
      place(points.map(([x, y, text]) => [x + dx, y + dy, text])).map(([text]) => text);
    const chosen = chosenAt(0, 0);
    expect(chosen.length).toBeLessThan(points.length);
    for (let d = 1; d <= 64; d++) {
      expect(chosenAt(d, d / 2)).toEqual(chosen);
    }
  });

  it("keeps names clear of points drawn without one", () => {
    const crowd = ["A", "B", "C"].map((text, i) => ({ x: 100 + i * 10, y: 100, text }));
    const labels = placePointLabels(crowd, [], {
      sizePx: 10,
      pointRadiusPx: 4,
      marginPx: 2,
      allPointsDrawn: true,
    });
    expect(labels.map(({ text, align }) => [text, align])).toContainEqual(["A", "right"]);
    expect(labels.find(({ text }) => text === "C")?.align).toBe("left");
    expect(labels.find(({ text }) => text === "B")?.align).toBe("center");
  });
});
