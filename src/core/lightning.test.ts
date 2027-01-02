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
import { shownLightning, type LightningPicture } from "./lightning";

const WORLD_PX_PER_DEG = 5.3;

const picture = (
  minutesOld: number,
  ...places: (readonly [number, number, number])[]
): LightningPicture => ({
  takenAtMs: 0,
  minutesOld,
  lonDeg: Float32Array.from(places, ([lon]) => lon),
  latDeg: Float32Array.from(places, ([, lat]) => lat),
  strength: Float32Array.from(places, ([, , strength]) => strength),
});
const seen = (pictures: readonly LightningPicture[], pxPerDeg = WORLD_PX_PER_DEG) =>
  shownLightning(pictures, pxPerDeg).map(({ lonDeg, minutesOld }) => [lonDeg, minutesOld]);

describe("lightning on a map", () => {
  it("is the newest of a neighborhood, and of that the strongest", () => {
    const now = picture(0, [10.25, 4.5, 0.25], [10.5, 4.5, 0.5]);
    const before = picture(5, [10.75, 4.5, 1]);
    expect(seen([now, before])).toEqual([[10.5, 0]]);
    expect(seen([before, now])).toEqual([[10.5, 0]]);
  });

  it("is more as the map grows", () => {
    const pictures = [picture(0, [10.25, 4.5, 0.25], [10.5, 4.5, 0.5], [11.5, 4.5, 0.5])];
    expect(seen(pictures)).toHaveLength(1);
    expect(seen(pictures, WORLD_PX_PER_DEG * 2)).toHaveLength(2);
    expect(seen(pictures, WORLD_PX_PER_DEG * 16)).toHaveLength(3);
  });

  it("is gone after half an hour, and the oldest comes first", () => {
    const pictures = [
      picture(0, [10, 0, 1]),
      picture(25, [20, 0, 1]),
      picture(15, [30, 0, 1]),
      picture(30, [40, 0, 1]),
    ];
    expect(seen(pictures)).toEqual([[20, 25], [30, 15], [10, 0]]);
  });

  it("is the same list while nothing changed, so that it can be drawn again", () => {
    const pictures = [picture(0, [10, 0, 1])];
    const first = shownLightning(pictures, WORLD_PX_PER_DEG);
    expect(shownLightning(pictures, WORLD_PX_PER_DEG * 1.01)).toBe(first);
    expect(shownLightning(pictures, WORLD_PX_PER_DEG * 16)).not.toBe(first);
  });
});
