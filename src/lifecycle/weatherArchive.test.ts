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

import { describe, expect, it, vi } from "vitest";
import type { NumberField } from "../core/numberField";
import type { ArchiveSlot } from "./productTimeArchive";
import {
  airPressureArchiveSource,
  airTemperatureArchiveSource,
  weatherTimeOf,
  flowArchiveSource,
} from "./weatherArchive";
import { PAST_CURRENTS_FROM_MS, PAST_CURRENTS_TO_MS } from "./pastSeaCurrents";
import { PAST_WEATHER_FROM_MS } from "./pastWeatherFields";
import { CURRENT_FORECASTS_FROM_MS, FORECASTS_FROM_MS, WEATHER_AHEAD_MS } from "./weatherFields";
import type { WeatherMapRequest } from "./weatherMaps";

const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 0, 1, 20, 20);
const FIELD: NumberField = { width: 1, height: 2, step: 0.01, values: Int16Array.of(1200, 1300) };
const { signal } = new AbortController();

const planOf = (utcMs: number, speed = 1) => airTemperatureArchiveSource().plan({ utcMs, speed }, NOW);
const slotsOf = (...args: Parameters<typeof planOf>): readonly ArchiveSlot[] => {
  const plan = planOf(...args);
  if ("none" in plan) throw new Error(plan.none);
  return plan.slots;
};
const hours = (speed: number) =>
  slotsOf(NOW, speed).map(({ fromMs, toMs }) => (toMs - fromMs) / HOUR);

describe("which temperatures are wanted", () => {
  it("is that of the hour while time stands still or runs as usual", () => {
    expect(hours(0)).toEqual([1]);
    expect(hours(1)).toEqual([1]);
    expect(slotsOf(NOW)[0]!.fromMs).toBe(Date.UTC(2027, 0, 1, 20));
  });

  it("is fewer the faster time runs, and the next one early", () => {
    expect(hours(1_800)).toEqual([1, 1]);
    expect(hours(-3_600)).toEqual([3, 3]);
    expect(hours(21_600)).toEqual([6, 6]);
    expect(hours(86_400)).toEqual([24, 24]);
  });

  it("is none outside the forecasts, or faster than they arrive", () => {
    expect(planOf(PAST_WEATHER_FROM_MS - 1)).toEqual({ none: "before" });
    expect(planOf(NOW + WEATHER_AHEAD_MS + 1)).toEqual({ none: "future" });
    expect(slotsOf(NOW + WEATHER_AHEAD_MS, 3_600)).toHaveLength(1);
    expect(planOf(NOW, 604_800)).toEqual({ none: "fast" });
  });
});

describe("the time a slot is shown by", () => {
  const slot = (fromMs: number, length: number) => ({ key: "", fromMs, toMs: fromMs + length * HOUR });
  const midnight = Date.UTC(2027, 0, 1);

  it("is its middle, or the last time before that with a field of its own", () => {
    expect(weatherTimeOf(slot(midnight, 1), NOW)).toBe(midnight + HOUR / 2);
    expect(weatherTimeOf(slot(midnight, 3), NOW)).toBe(midnight);
    expect(weatherTimeOf(slot(midnight, 24), NOW)).toBe(midnight + 12 * HOUR);
  });

  it("is a full hour before there are forecasts, as ERA5 has each", () => {
    const night = Date.UTC(1987, 9, 16);
    expect(weatherTimeOf(slot(night, 1), NOW)).toBe(night);
    expect(weatherTimeOf(slot(night, 3), NOW)).toBe(night + HOUR);
    expect(weatherTimeOf(slot(FORECASTS_FROM_MS - 24 * HOUR, 24), NOW)).toBe(FORECASTS_FROM_MS - 12 * HOUR);
  });

  it("is never later than there are forecasts", () => {
    const last = NOW + WEATHER_AHEAD_MS;
    expect(weatherTimeOf(slot(last - HOUR / 4, 24), NOW)).toBeLessThanOrEqual(last);
  });
});

describe("the temperature handed on", () => {
  const setup = (answer: "map" | "none", runMs: number | null = NOW - 8 * HOUR) => {
    const asked: WeatherMapRequest[] = [];
    const revokeObjectURL = vi.fn();
    const source = airTemperatureArchiveSource({
      nowMs: () => NOW,
      loadMap: (request) => {
        asked.push(request);
        const map = { kind: "airTemperature" as const, png: new Uint8Array([1]), field: FIELD, runMs };
        return Promise.resolve(answer === "map" ? map : null);
      },
      createObjectURL: () => "blob:air",
      revokeObjectURL,
    });
    return { source, asked, revokeObjectURL };
  };

  it("has its time, its numbers, and its forecast, and frees its picture", async () => {
    const { source, asked, revokeObjectURL } = setup("map");
    const view = await source.load(slotsOf(NOW)[0]!, signal);
    const atMs = Date.UTC(2027, 0, 1, 20, 30);
    expect(asked).toEqual([{ kind: "airTemperature", atMs, wallMs: NOW }]);
    expect(view).toMatchObject({
      sourceId: "ecmwf-air-temperature-v1",
      src: "blob:air",
      validTimeMs: atMs,
      airTemperature: FIELD,
      forecastRunMs: NOW - 8 * HOUR,
    });
    source.discard?.(view!);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:air");
  });

  it("is nothing when there is no forecast", async () => {
    await expect(setup("none").source.load(slotsOf(NOW)[0]!, signal)).resolves.toBeNull();
  });

  it("names no forecast when it is from none", async () => {
    const { source } = setup("map", null);
    const view = await source.load(slotsOf(Date.UTC(1953, 1, 1, 3))[0]!, signal);
    expect(view!.validTimeMs).toBe(Date.UTC(1953, 1, 1, 3));
    expect(view).not.toHaveProperty("forecastRunMs");
  });
});

describe("the air pressure handed on", () => {
  it("has its time, its lines, and its forecast", async () => {
    const asked: WeatherMapRequest[] = [];
    const center = { kind: "low" as const, lonDeg: 5, latDeg: 51, hPa: 973 };
    const source = airPressureArchiveSource({
      nowMs: () => NOW,
      loadMap: (request) => {
        asked.push(request);
        const drawn = { kind: "airPressure" as const, isobars: [], centers: [center] };
        return Promise.resolve({ ...drawn, field: FIELD, runMs: NOW - 8 * HOUR });
      },
    });
    const view = await source.load(slotsOf(NOW)[0]!, signal);
    const atMs = Date.UTC(2027, 0, 1, 20, 30);
    expect(asked).toEqual([{ kind: "airPressure", atMs, wallMs: NOW }]);
    expect(view).toEqual({
      validTimeMs: atMs,
      forecastRunMs: NOW - 8 * HOUR,
      origin: "archive",
      isobars: [],
      centers: [center],
      field: FIELD,
    });
  });
});

describe("the wind handed on", () => {
  const setup = () => {
    const asked: WeatherMapRequest[] = [];
    const loadMap = (request: WeatherMapRequest) => {
      asked.push(request);
      const flow = { east: FIELD, north: FIELD };
      return Promise.resolve({ kind: request.kind as "wind", flow, gust: null, runMs: NOW - 8 * HOUR });
    };
    const sourceOf = (kind: "wind" | "jetStream") =>
      flowArchiveSource(kind, { nowMs: () => NOW, loadMap });
    return { asked, sourceOf };
  };

  it("has its time and its forecast, near the ground and high up", async () => {
    const { asked, sourceOf } = setup();
    for (const kind of ["wind", "jetStream"] as const) {
      const view = await sourceOf(kind).load(slotsOf(NOW)[0]!, signal);
      expect(view).toEqual({
        validTimeMs: Date.UTC(2027, 0, 1, 20, 30),
        forecastRunMs: NOW - 8 * HOUR,
        origin: "archive",
        flow: { east: FIELD, north: FIELD },
        gust: null,
      });
    }
    expect(asked.map(({ kind }) => kind)).toEqual(["wind", "jetStream"]);
  });

  it("asks for what only a click tells, such as gusts, but not while time races", async () => {
    const { asked, sourceOf } = setup();
    await sourceOf("wind").load(slotsOf(NOW, 1_800)[0]!, signal);
    await sourceOf("wind").load(slotsOf(NOW, 7_200)[0]!, signal);
    expect(asked.map(({ hasDetails }) => hasDetails)).toEqual([true, false]);
  });
});

describe("the waves handed on", () => {
  it("have a picture of their own, which is freed with them", async () => {
    const revokeObjectURL = vi.fn();
    const flow = { east: FIELD, north: FIELD };
    const source = flowArchiveSource("waves", {
      nowMs: () => NOW,
      loadMap: () =>
        Promise.resolve({
          kind: "waves",
          flow,
          gust: null,
          waves: { png: new Uint8Array([1]), height: FIELD, period: null },
          runMs: null,
        }),
      createObjectURL: () => "blob:waves",
      revokeObjectURL,
    });
    const view = await source.load(slotsOf(NOW)[0]!, signal);
    expect(view).toMatchObject({ flow, waves: { src: "blob:waves", height: FIELD, period: null } });
    expect(view!.waves).not.toHaveProperty("png");
    source.discard?.(view!);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:waves");
  });
});

describe("which currents of the sea are wanted", () => {
  const source = flowArchiveSource("seaCurrents");
  const currentsAt = (utcMs: number, speed = 1) => source.plan({ utcMs, speed }, NOW);
  const spans = (utcMs: number, speed?: number) => {
    const plan = currentsAt(utcMs, speed);
    if ("none" in plan) throw new Error(plan.none);
    return plan.slots.map(({ fromMs, toMs }) => [new Date(fromMs).toISOString().slice(0, 13), (toMs - fromMs) / HOUR]);
  };

  it("is that of the day in the past, and of three hours since there are forecasts", () => {
    expect(spans(Date.UTC(2005, 7, 29, 14))).toEqual([["2005-08-29T00", 24]]);
    expect(spans(NOW)).toEqual([["2027-01-01T18", 3]]);
    expect(spans(NOW, 1_800)).toEqual([["2027-01-01T18", 3], ["2027-01-01T21", 3]]);
  });

  it("is shown by the middle of the day, which its file is the mean of", () => {
    const plan = currentsAt(Date.UTC(2005, 7, 29, 14));
    if ("none" in plan) throw new Error(plan.none);
    expect(weatherTimeOf(plan.slots[0]!, NOW)).toBe(Date.UTC(2005, 7, 29, 12));
  });

  it("is none before 1993, and between the past and the forecasts", () => {
    expect(currentsAt(PAST_CURRENTS_FROM_MS - 1)).toEqual({ none: "before" });
    expect(currentsAt(PAST_CURRENTS_TO_MS)).toEqual({ none: "missing" });
    expect(currentsAt(CURRENT_FORECASTS_FROM_MS - 1)).toEqual({ none: "missing" });
    expect(spans(CURRENT_FORECASTS_FROM_MS)).toHaveLength(1);
    // The next day would be in the gap.
    expect(spans(PAST_CURRENTS_TO_MS - HOUR, 86_400)).toEqual([["2023-12-31T00", 24]]);
  });
});
