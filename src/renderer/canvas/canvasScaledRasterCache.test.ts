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

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __clearScaledRasterCacheForTests,
  getScaledRasterForDraw,
} from "./canvasScaledRasterCache";

const drawImage = vi.fn();
const source = { width: 5400, height: 2700 } as HTMLCanvasElement;

function requestTimes(times: number, width: number, key = "map"): HTMLCanvasElement | null {
  let last: HTMLCanvasElement | null = null;
  for (let i = 0; i < times; i++) {
    last = getScaledRasterForDraw(source, key, width, width / 2);
  }
  return last;
}

describe("getScaledRasterForDraw", () => {
  beforeEach(() => {
    __clearScaledRasterCacheForTests();
    drawImage.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("makes one copy at the drawn size once that size has settled, then reuses it", () => {
    expect(requestTimes(7, 1920)).toBeNull();
    const copy = requestTimes(1, 1920);
    expect(copy).toMatchObject({ width: 1920, height: 960 });
    expect(requestTimes(5, 1920)).toBe(copy);
    expect(drawImage).toHaveBeenCalledTimes(1);
  });

  it("makes no copy while the size changes on every request, as when zooming", () => {
    for (let width = 1920; width < 1980; width++) {
      expect(requestTimes(1, width)).toBeNull();
    }
    expect(drawImage).not.toHaveBeenCalled();
  });

  it("does not reuse a copy of a different raster", () => {
    const copy = requestTimes(8, 1920, "july");
    expect(copy).not.toBeNull();
    expect(requestTimes(1, 1920, "august")).toBeNull();
    expect(requestTimes(8, 1920, "august")).not.toBe(copy);
  });

  it("leaves a raster that is close to the drawn size alone", () => {
    expect(requestTimes(20, 5000)).toBeNull();
  });
});
