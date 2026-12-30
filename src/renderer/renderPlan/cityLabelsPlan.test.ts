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
import {
  normalizeCityLabelsPresentation,
  type CityLabelsPresentation,
} from "../../core/cityLabelsPresentation";
import type { MapPlace } from "../../core/earthMap";
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { buildCityLabelsRenderPlan } from "./cityLabelsPlan";

const place = (name: string, lonDeg: number, latDeg: number, minZoom: number, isCapital = false): MapPlace => ({
  name,
  lonDeg,
  latDeg,
  minZoom,
  isCapital,
});
const PLACES = [
  place("Paris", 2.35, 48.86, 2, true),
  place("Lagos", 3.4, 6.45, 2),
  place("Canberra", 149.1, -35.3, 3, true),
  place("Lyon", 4.83, 45.77, 4.5),
];
const itemsFor = (
  presentation: Partial<CityLabelsPresentation> = {},
  { scale = 1, pins = [] as DrawnPinNames["pins"] } = {},
) =>
  buildCityLabelsRenderPlan({
    viewportWidthPx: 1920,
    viewportHeightPx: 960,
    camera: { ...IDENTITY_SCENE_CAMERA, scale },
    layerOpacity: 1,
    payload: {
      kind: "cityLabels",
      places: PLACES,
      pinNames: { scale: "medium", pins },
      presentation: normalizeCityLabelsPresentation(presentation),
    },
  }).items;
const namesFor = (...args: Parameters<typeof itemsFor>) =>
  itemsFor(...args).flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("city labels plan", () => {
  it("names the great cities on the whole world, and more as the view zooms in or by choice", () => {
    expect(namesFor()).toEqual(["Paris", "Lagos", "Canberra"]);
    expect(namesFor({ density: "few" })).toEqual(["Paris", "Lagos"]);
    expect(namesFor({ density: "many" })).toEqual(["Paris", "Lagos", "Canberra", "Lyon"]);
    expect(namesFor({}, { scale: 4 })).toContain("Lagos");
  });

  it("leaves a city to the pin that already names it", () => {
    const pins = [{ name: "Home", lonDeg: 2.4, latDeg: 48.8, hasTime: false }];
    expect(namesFor({}, { pins })).toEqual(["Lagos", "Canberra"]);
  });

  it("rings capitals, and can name only those", () => {
    const paths = (presentation: Partial<CityLabelsPresentation>) =>
      itemsFor(presentation).filter((item) => item.kind === "path2d").length;
    expect(paths({})).toBe(3 + 2);
    expect(namesFor({ capitalsOnly: true })).toEqual(["Paris", "Canberra"]);
    expect(paths({ capitalsOnly: true })).toBe(2 + 2);
  });

  it("draws names larger on request", () => {
    const size = (presentation: Partial<CityLabelsPresentation>) =>
      itemsFor(presentation).flatMap((item) => (item.kind === "text" ? [item.font.sizePx] : []))[0]!;
    expect(size({ size: "large" })).toBeGreaterThan(size({}));
    expect(size({ size: "small" })).toBeLessThan(size({}));
  });
});
