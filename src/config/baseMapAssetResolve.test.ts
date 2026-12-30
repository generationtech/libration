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
import { existsSync } from "node:fs";
import { detailTileSrc } from "../core/rasterDetail";
import {
  baseMapDetailForImageSrc,
  resolveEquirectBaseMapAsset,
  resolveEquirectBaseMapImageSrc,
} from "./baseMapAssetResolve";

describe("baseMapDetailForImageSrc", () => {
  it("finds every tile of every month of the default map, and they are in the bundle", () => {
    const patterns = new Set<string>();
    for (let month = 0; month < 12; month++) {
      const src = resolveEquirectBaseMapImageSrc("equirect-world-blue-marble-tb-v1", {
        productInstantMs: Date.UTC(2024, month, 15),
      });
      const detail = baseMapDetailForImageSrc(src)!;
      expect(detail.srcPattern).toContain(`/${String(month + 1).padStart(2, "0")}/`);
      patterns.add(detail.srcPattern);
      for (let row = 0; row < detail.rows; row++) {
        for (let column = 0; column < detail.columns; column++) {
          expect(existsSync(`public${detailTileSrc(detail, column, row)}`)).toBe(true);
        }
      }
    }
    expect(patterns.size).toBe(12);
  });

  it("finds none for a map without them", () => {
    expect(baseMapDetailForImageSrc("/maps/world-equirectangular-political.jpg")).toBeUndefined();
    expect(
      baseMapDetailForImageSrc("/maps/variants/equirect-world-blue-marble-tb-v1/base.jpg"),
    ).toBeUndefined();
  });
});

describe("baseMapAssetResolve month-aware integration", () => {
  it("static families resolve the same path regardless of product instant", () => {
    const ms = Date.UTC(2030, 0, 1);
    expect(resolveEquirectBaseMapImageSrc("equirect-world-political-v1", { productInstantMs: ms })).toBe(
      "/maps/world-equirectangular-political.jpg",
    );
    expect(resolveEquirectBaseMapImageSrc("equirect-world-legacy-v1", { productInstantMs: ms })).toBe(
      "/maps/world-equirectangular.jpg",
    );
  });

  it("month-aware terrain family resolves the month file from UTC civil month of product instant", () => {
    const july = Date.UTC(2024, 6, 15);
    expect(resolveEquirectBaseMapImageSrc("equirect-world-blue-marble-t-v1", { productInstantMs: july })).toBe(
      "/maps/variants/equirect-world-blue-marble-t-v1/07.jpg",
    );
  });

  it("unknown ids still resolve to the global default map raster", () => {
    const ms = Date.UTC(2024, 6, 15);
    expect(resolveEquirectBaseMapImageSrc("not-a-real-family", { productInstantMs: ms })).toBe(
      "/maps/variants/equirect-world-blue-marble-tb-v1/07.jpg",
    );
  });

  it("exposes catalog src as family base for month-aware assets", () => {
    const asset = resolveEquirectBaseMapAsset("equirect-world-blue-marble-t-v1");
    expect(asset.src).toBe("/maps/variants/equirect-world-blue-marble-t-v1/base.jpg");
    expect(asset.variantMode).toBe("monthOfYear");
  });

  it("aliases historical topography ids to the canonical Blue Marble topography family id", () => {
    const ms = Date.UTC(2024, 8, 1);
    expect(resolveEquirectBaseMapImageSrc("equirect-world-topo-v1", { productInstantMs: ms })).toBe(
      "/maps/variants/equirect-world-blue-marble-t-v1/09.jpg",
    );
    expect(resolveEquirectBaseMapImageSrc("equirect-world-topography-v1", { productInstantMs: ms })).toBe(
      "/maps/variants/equirect-world-blue-marble-t-v1/09.jpg",
    );
  });

  it("aliases the removed static topography id to the family its raster was copied from", () => {
    const ms = Date.UTC(2024, 9, 1);
    expect(resolveEquirectBaseMapAsset("equirect-world-topography-ne-v1").id).toBe(
      "equirect-world-blue-marble-tb-v1",
    );
    expect(resolveEquirectBaseMapImageSrc("equirect-world-topography-ne-v1", { productInstantMs: ms })).toBe(
      "/maps/variants/equirect-world-blue-marble-tb-v1/10.jpg",
    );
  });

  it("excluded month rasters for month-aware families roll back to the first non-excluded month", () => {
    const july = Date.UTC(2024, 6, 10);
    const ex = new Set<string>(["/maps/variants/equirect-world-blue-marble-t-v1/07.jpg"]);
    expect(
      resolveEquirectBaseMapImageSrc("equirect-world-blue-marble-t-v1", {
        productInstantMs: july,
        excludedImageSrcs: ex,
      }),
    ).toBe("/maps/variants/equirect-world-blue-marble-t-v1/06.jpg");
  });

  it("January with January excluded chooses December when December is not excluded", () => {
    const jan = Date.UTC(2024, 0, 10);
    const ex = new Set<string>(["/maps/variants/equirect-world-blue-marble-t-v1/01.jpg"]);
    expect(
      resolveEquirectBaseMapImageSrc("equirect-world-blue-marble-t-v1", {
        productInstantMs: jan,
        excludedImageSrcs: ex,
      }),
    ).toBe("/maps/variants/equirect-world-blue-marble-t-v1/12.jpg");
  });

  it("excluded family base falls back to the global default", () => {
    const july = Date.UTC(2024, 6, 10);
    const monthPaths = [...Array(12).keys()].map(
      (i) => `/maps/variants/equirect-world-blue-marble-t-v1/${String(i + 1).padStart(2, "0")}.jpg`,
    );
    const ex = new Set<string>([...monthPaths, "/maps/variants/equirect-world-blue-marble-t-v1/base.jpg"]);
    expect(
      resolveEquirectBaseMapImageSrc("equirect-world-blue-marble-t-v1", {
        productInstantMs: july,
        excludedImageSrcs: ex,
      }),
    ).toBe("/maps/variants/equirect-world-blue-marble-tb-v1/base.jpg");
  });

  it("static families fall back to the global default when the primary src is excluded", () => {
    const ms = Date.UTC(2030, 0, 1);
    const ex = new Set<string>(["/maps/world-equirectangular-political.jpg"]);
    expect(
      resolveEquirectBaseMapImageSrc("equirect-world-political-v1", { productInstantMs: ms, excludedImageSrcs: ex }),
    ).toBe("/maps/variants/equirect-world-blue-marble-tb-v1/base.jpg");
  });
});
