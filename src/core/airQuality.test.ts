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
  AIR_POLLUTANTS,
  airQualityAt,
  airQualityCities,
  airQualityClass,
  airQualityText,
  isAirBad,
  NO_INDEX,
  type AirQualitySpan,
} from "./airQuality";
import { normalizeAirQualityPresentation } from "./airQualityPresentation";

const PLACE = { name: "Delhi", lonDeg: 77.2, latDeg: 28.6, isPin: false };
const HOUR_MS = 3_600_000;

/** Two steps of three hours. */
function spanWith(us: Partial<Record<(typeof AIR_POLLUTANTS)[number], [number, number]>>): AirQualitySpan {
  const none: [number, number] = [NO_INDEX, NO_INDEX];
  return {
    fromMs: 0,
    stepMs: 3 * HOUR_MS,
    steps: 2,
    series: [
      {
        place: PLACE,
        parts: {
          us: Int16Array.from(AIR_POLLUTANTS.flatMap((p) => us[p] ?? none)),
          european: new Int16Array(2 * AIR_POLLUTANTS.length).fill(NO_INDEX),
        },
      },
    ],
  };
}

describe("air quality", () => {
  it("is that of the worst pollutant, in the step that holds the time", () => {
    const span = spanWith({ pm2_5: [120, 40], ozone: [30, 70] });
    expect(airQualityAt(span, 2 * HOUR_MS, "us")).toEqual([{ place: PLACE, index: 120, cause: "pm2_5" }]);
    expect(airQualityAt(span, 3 * HOUR_MS, "us")).toEqual([{ place: PLACE, index: 70, cause: "ozone" }]);
  });

  it("is nothing where no number is known, or outside the span", () => {
    const span = spanWith({ pm10: [20, NO_INDEX] });
    expect(airQualityAt(span, 4 * HOUR_MS, "us")).toEqual([]);
    expect(airQualityAt(span, 0, "european")).toEqual([]);
    expect(airQualityAt(span, -1, "us")).toEqual([]);
    expect(airQualityAt(span, 6 * HOUR_MS, "us")).toEqual([]);
  });

  it("has the highest index of a class still in it", () => {
    expect([50, 51, 150, 301].map((index) => airQualityClass(index, "us").name)).toEqual([
      "good",
      "moderate",
      "unhealthy for sensitive groups",
      "hazardous",
    ]);
    expect([20, 21, 101].map((index) => airQualityClass(index, "european").name)).toEqual([
      "good",
      "fair",
      "extremely poor",
    ]);
    expect([isAirBad(100, "us"), isAirBad(101, "us"), isAirBad(61, "european")]).toEqual([false, true, true]);
  });

  it("is told with its class and the reason, and no higher than its scale goes", () => {
    const reading = { place: PLACE, index: 191, cause: "pm2_5" } as const;
    expect(airQualityText(reading, "us")).toBe(
      "Air at Delhi: 191, unhealthy, from fine particles (PM2.5)",
    );
    expect(airQualityText({ ...reading, index: 1381 }, "us")).toContain("500+, hazardous");
    expect(airQualityText({ ...reading, index: 369 }, "european")).toContain("369, extremely poor");
  });

  it("is asked for at the first of the cities that lie near each other, and at a limited number", () => {
    const near = [PLACE, { name: "Meerut", lonDeg: 77.7, latDeg: 29 }, { name: "Mumbai", lonDeg: 72.9, latDeg: 19 }];
    expect(airQualityCities(near).map(({ name }) => name)).toEqual(["Delhi", "Mumbai"]);
    const many = Array.from({ length: 400 }, (_, i) => ({
      name: String(i),
      lonDeg: (i % 40) * 8 - 160,
      latDeg: Math.floor(i / 40) * 10 - 45,
    }));
    expect(airQualityCities(many)).toHaveLength(200);
  });

  it("keeps settings that make sense, and falls back on the others", () => {
    expect(normalizeAirQualityPresentation({ scale: "european", badOnly: true })).toEqual({
      scale: "european",
      badOnly: true,
      showCause: false,
    });
    expect(normalizeAirQualityPresentation({ scale: "mars" }).scale).toBe("us");
    expect(normalizeAirQualityPresentation(null).scale).toBe("us");
  });
});
