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
import type { AirReading } from "../../core/airQuality";
import { normalizeAirQualityPresentation } from "../../core/airQualityPresentation";
import { AIR_QUALITY_KIND } from "../../layers/airQualityPayload";
import { airReadingAt, buildAirQualityRenderPlan } from "./airQualityPlan";

const at = (lonDeg: number, index: number, isPin = false): AirReading => ({
  place: { name: String(index), lonDeg, latDeg: 20, isPin },
  index,
  cause: "ozone",
});
const itemsFor = (readings: AirReading[], presentation = {}, pins: { lonDeg: number }[] = []) =>
  buildAirQualityRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: {
      kind: AIR_QUALITY_KIND,
      readings,
      pinNames: {
        scale: "medium",
        pins: pins.map(({ lonDeg }) => ({ lonDeg, latDeg: 20, name: "A place", hasTime: false })),
      },
      presentation: normalizeAirQualityPresentation(presentation),
    },
  }).items;
const textsIn = (items: ReturnType<typeof itemsFor>) =>
  items.flatMap((item) => (item.kind === "text" ? [item] : []));

describe("air quality plan", () => {
  it("writes the index at the left of its place, each class in a color of its own", () => {
    const items = itemsFor([at(0, 30), at(40, 170)]);
    const fills = items.flatMap((item) => (item.kind === "path2d" ? [item.fill] : []));
    expect(new Set(fills).size).toBe(2);
    const [first] = textsIn(items);
    expect(first!.text).toBe("30");
    expect(first!.x).toBeLessThan(900);
  });

  it("writes the reason beside it if asked", () => {
    expect(textsIn(itemsFor([at(0, 30)], { showCause: true }))[0]!.text).toBe("30 ozone");
  });

  it("gives room to the first of those that are too near to each other", () => {
    expect(textsIn(itemsFor([at(0, 30), at(1, 40), at(40, 45)])).map(({ text }) => text)).toEqual([
      "30",
      "45",
    ]);
  });

  it("keeps clear of a pin and its name, unless it is that of the pin", () => {
    expect(textsIn(itemsFor([at(0, 30)], {}, [{ lonDeg: 0 }]))).toEqual([]);
    expect(textsIn(itemsFor([at(0, 30, true)], {}, [{ lonDeg: 0 }]))).toHaveLength(1);
  });

  it("is read by a click on the number or the dot, and not beside them", () => {
    const payload = {
      kind: AIR_QUALITY_KIND,
      readings: [at(179, 30), at(-60, 170)],
      pinNames: { scale: "medium" as const, pins: [] },
      presentation: normalizeAirQualityPresentation({}),
    };
    const read = (lonDeg: number, latDeg = 20) =>
      airReadingAt(payload, { lonDeg, latDeg }, 0.2, 1800)?.index ?? null;
    expect([read(-60), read(-65), read(179), read(-180.5)]).toEqual([170, 170, 30, 30]);
    expect([read(-57), read(-80), read(-60, 30)]).toEqual([null, null, null]);
  });

  it("is empty without places", () => {
    expect(itemsFor([])).toEqual([]);
  });
});
