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
import { normalizeBaseMapPresentation } from "../../config/baseMapPresentation";
import { WORLD_EQUIRECTANGULAR_SRC } from "../../layers/baseMapLayer";
import type { RasterDetail } from "../../core/rasterDetail";
import { buildBaseRasterMapRenderPlan } from "./sceneBaseRasterMapPlan";

describe("buildBaseRasterMapRenderPlan", () => {
  it("emits a single imageBlit covering the viewport with the given src", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 800,
      viewportHeightPx: 400,
    });
    expect(plan.items).toHaveLength(1);
    const item = plan.items[0];
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect(item.src).toBe(WORLD_EQUIRECTANGULAR_SRC);
    expect(item.x).toBe(0);
    expect(item.y).toBe(0);
    expect(item.width).toBe(800);
    expect(item.height).toBe(400);
    expect("cssFilter" in item).toBe(false);
  });

  it("adds cssFilter to imageBlit when presentation is non-default for B/C/S", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({ brightness: 1.1, contrast: 1, gamma: 1, saturation: 1 }),
    });
    const item = plan.items[0]!;
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect(item.cssFilter).toBe("brightness(1.1)");
  });

  it("adds gamma to imageBlit when presentation.gamma is not 1 (only-gamma is still no cssFilter)", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({
        brightness: 1,
        contrast: 1,
        gamma: 1.2,
        saturation: 1,
      }),
    });
    const item = plan.items[0]!;
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect(item.gamma).toBe(1.2);
    expect("cssFilter" in item).toBe(false);
  });

  it("omits gamma on imageBlit when presentation.gamma is 1", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 10,
      viewportHeightPx: 10,
      presentation: normalizeBaseMapPresentation({ gamma: 1 }),
    });
    const item = plan.items[0]!;
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect("gamma" in item).toBe(false);
  });

  it("returns an empty plan when viewport dimensions are non-positive", () => {
    expect(
      buildBaseRasterMapRenderPlan({
        src: "/maps/x.jpg",
        viewportWidthPx: 0,
        viewportHeightPx: 100,
      }).items,
    ).toEqual([]);
    expect(
      buildBaseRasterMapRenderPlan({
        src: "/maps/x.jpg",
        viewportWidthPx: 10,
        viewportHeightPx: -1,
      }).items,
    ).toEqual([]);
  });

  it("adds cssFilter from readability night veil alone when presentation is default", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({ brightness: 1, contrast: 1, gamma: 1, saturation: 1 }),
      readabilityNightVeil01: 1,
    });
    const item = plan.items[0]!;
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect(item.cssFilter).toBeDefined();
    expect(item.cssFilter).toContain("brightness(");
    expect(item.cssFilter).toContain("contrast(");
  });

  it("merges presentation cssFilter with readability fragment", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({ brightness: 1.1, contrast: 1, gamma: 1, saturation: 1 }),
      readabilityNightVeil01: 1,
    });
    const item = plan.items[0]!;
    expect(item.kind).toBe("imageBlit");
    if (item.kind !== "imageBlit") {
      return;
    }
    expect(item.cssFilter).toContain("brightness(1.1)");
    expect(item.cssFilter).toMatch(/brightness\(1\.1\).*brightness\(1\./);
  });

  it("attenuates readability css when overlayReadabilityLiftScale01 is low", () => {
    const full = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({ brightness: 1, contrast: 1, gamma: 1, saturation: 1 }),
      readabilityNightVeil01: 1,
      overlayReadabilityLiftScale01: 1,
    });
    const weak = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 100,
      viewportHeightPx: 50,
      presentation: normalizeBaseMapPresentation({ brightness: 1, contrast: 1, gamma: 1, saturation: 1 }),
      readabilityNightVeil01: 1,
      overlayReadabilityLiftScale01: 0.35,
    });
    const iFull = full.items[0]!;
    const iWeak = weak.items[0]!;
    expect(iFull.kind).toBe("imageBlit");
    expect(iWeak.kind).toBe("imageBlit");
    if (iFull.kind !== "imageBlit" || iWeak.kind !== "imageBlit") {
      return;
    }
    const mFull = iFull.cssFilter!.match(/brightness\(([\d.]+)\)/);
    const mWeak = iWeak.cssFilter!.match(/brightness\(([\d.]+)\)/);
    expect(mFull && mWeak).toBeTruthy();
    expect(Number(mWeak![1])).toBeLessThan(Number(mFull![1]));
  });

  it("maps the dest rect through the scene camera while keeping src unchanged", () => {
    const plan = buildBaseRasterMapRenderPlan({
      src: WORLD_EQUIRECTANGULAR_SRC,
      viewportWidthPx: 800,
      viewportHeightPx: 400,
      camera: { scale: 2, centerU: 0.5, centerV: 0.5 },
    });
    const item = plan.items[0];
    expect(item?.kind).toBe("imageBlit");
    if (item?.kind !== "imageBlit") {
      return;
    }
    expect(item.src).toBe(WORLD_EQUIRECTANGULAR_SRC);
    expect(item.x).toBeCloseTo(-400, 8);
    expect(item.y).toBeCloseTo(-200, 8);
    expect(item.width).toBeCloseTo(1600, 8);
    expect(item.height).toBeCloseTo(800, 8);
  });
});

describe("base map detail tiles", () => {
  const detail: RasterDetail = {
    srcPattern: "/detail/{column}-{row}.webp",
    columns: 8,
    rows: 4,
    tilePx: 100,
    marginPx: 2,
  };
  const itemsAt = (scale: number, centerU: number, extra: { devicePixelRatio?: number } = {}) =>
    buildBaseRasterMapRenderPlan({
      src: "/map.jpg",
      detail,
      viewportWidthPx: 200,
      viewportHeightPx: 100,
      camera: { scale, centerU, centerV: 0.5 },
      presentation: normalizeBaseMapPresentation({ gamma: 0.8, contrast: 1.1 }),
      ...extra,
    }).items.filter((item) => item.kind === "imageBlit");

  it("waits until the map is drawn large enough for them to show", () => {
    expect(itemsAt(2.4, 0.5).map((item) => item.src)).toEqual(["/map.jpg"]);
    expect(itemsAt(2.6, 0.5).length).toBeGreaterThan(1);
    expect(itemsAt(1.3, 0.5, { devicePixelRatio: 2 }).length).toBeGreaterThan(1);
  });

  it("draws only the tiles in view, over the whole map, in the map's own colours", () => {
    const [map, ...tiles] = itemsAt(8, 0.44);
    expect(map!.src).toBe("/map.jpg");
    expect(tiles.map((tile) => tile.src)).toEqual([
      "/detail/3-1.webp",
      "/detail/4-1.webp",
      "/detail/3-2.webp",
      "/detail/4-2.webp",
    ]);
    for (const tile of tiles) {
      expect([tile.gamma, tile.cssFilter]).toEqual([map!.gamma, map!.cssFilter]);
    }
  });

  it("overlaps neighbours by their margins and stops at the poles", () => {
    const tiles = itemsAt(4, 0.5).slice(1);
    const tile = (src: string) => tiles.find((candidate) => candidate.src === `/detail/${src}.webp`)!;
    // At zoom 4 a tile pixel is one screen pixel.
    const [left, right] = [tile("3-1"), tile("4-1")];
    expect(left.x + left.width - right.x).toBeCloseTo(4, 6);
    const [upper, lower] = [tile("3-1"), tile("3-2")];
    expect(upper.y + upper.height - lower.y).toBeCloseTo(4, 6);
    const top = buildBaseRasterMapRenderPlan({
      src: "/map.jpg",
      detail,
      viewportWidthPx: 200,
      viewportHeightPx: 100,
      camera: { scale: 4, centerU: 0.5, centerV: 0.1 },
    }).items.find((item) => item.kind === "imageBlit" && item.src.endsWith("3-0.webp"));
    expect(top).toMatchObject({ height: 102 });
  });

  it("draws both sides of a view that crosses ±180°", () => {
    const sources = itemsAt(8, 1).map((item) => item.src);
    expect(sources).toContain("/detail/7-1.webp");
    expect(sources).toContain("/detail/0-1.webp");
  });
});
