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

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  __clearGammaRasterCacheForTests,
  buildGammaRasterCacheKey,
  getGammaAdjustedCanvasForImage,
} from "./canvasGammaRasterCache";

describe("getGammaAdjustedCanvasForImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    __clearGammaRasterCacheForTests();
  });

  it("keeps what is being drawn, and drops the least recently drawn when full", () => {
    vi.stubGlobal("document", {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: () => undefined,
          getImageData: () => ({ data: new Uint8ClampedArray(4) }),
          putImageData: () => undefined,
        }),
      }),
    });
    // Three of these fit, a fourth does not.
    const image = { naturalWidth: 6000, naturalHeight: 3500 } as HTMLImageElement;
    const draw = (src: string) => getGammaAdjustedCanvasForImage(image, src, 1.2);
    const [a, b, c] = [draw("a"), draw("b"), draw("c")];
    expect(draw("a")).toBe(a);
    draw("d");
    expect(draw("a")).toBe(a);
    expect(draw("c")).toBe(c);
    expect(draw("b")).not.toBe(b);
  });
});

describe("buildGammaRasterCacheKey", () => {
  it("changes when gamma changes (same src and dimensions)", () => {
    const a = buildGammaRasterCacheKey("https://e/x.jpg", 1920, 1080, 1.0);
    const b = buildGammaRasterCacheKey("https://e/x.jpg", 1920, 1080, 1.1);
    expect(a).not.toBe(b);
  });

  it("changes when natural dimensions change", () => {
    const a = buildGammaRasterCacheKey("https://e/x.jpg", 800, 400, 1.1);
    const b = buildGammaRasterCacheKey("https://e/x.jpg", 801, 400, 1.1);
    expect(a).not.toBe(b);
  });

  it("changes when src changes", () => {
    const a = buildGammaRasterCacheKey("a.jpg", 100, 100, 1.2);
    const b = buildGammaRasterCacheKey("b.jpg", 100, 100, 1.2);
    expect(a).not.toBe(b);
  });

  it("is stable for the same parameters", () => {
    const a = buildGammaRasterCacheKey("a.jpg", 10, 20, 1.2000001);
    const b = buildGammaRasterCacheKey("a.jpg", 10, 20, 1.2);
    expect(a).toBe(b);
  });
});
