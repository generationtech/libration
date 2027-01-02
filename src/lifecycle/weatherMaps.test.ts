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
import { createMapLine } from "../core/mapLine";
import { GAP } from "../core/numberField";
import type { WeatherFieldName } from "./weatherFields";
import { buffersOf, createWeatherMapLoader } from "./weatherMaps";

const field = { width: 2, height: 2, step: 1, values: new Int16Array(4) };

it("hands on all the memory of a map, of the picture or of the lines", () => {
  const png = new Uint8Array(3);
  expect(buffersOf({ kind: "airTemperature", png, field, runMs: 0 })).toEqual([
    field.values.buffer,
    png.buffer,
  ]);
  const lines = [0, 10].map((latDeg) => createMapLine(Float32Array.of(0, latDeg, 20, latDeg + 5)));
  const isobars = [{ hPa: 1000, lines }];
  const buffers = buffersOf({ kind: "airPressure", isobars, centers: [], field, runMs: 0 });
  expect(buffers[0]).toBe(field.values.buffer);
  const held = lines.flatMap(({ lonLat }) => lonLat.map(({ buffer }) => buffer));
  expect(new Set(buffers.slice(1))).toEqual(new Set(held));
  expect(new Set(buffers).size).toBe(buffers.length);
});

describe("a map of the wind", () => {
  const { signal } = new AbortController();
  const when = { atMs: 0, wallMs: 0 };
  const grid = (value: number) => ({
    width: 4,
    height: 5,
    step: 1,
    values: new Int16Array(20).fill(value),
  });
  const setup = (gust: "known" | "unknown" | "broken") => {
    const asked: WeatherFieldName[][] = [];
    const load = createWeatherMapLoader(undefined, ({ names }) => {
      asked.push([...names]);
      if (names[0] !== "gust") return Promise.resolve({ fields: [grid(3), grid(4)], runMs: 7 });
      if (gust === "broken") return Promise.reject(new Error("no answer"));
      return Promise.resolve(gust === "known" ? { fields: [grid(9)], runMs: 7 } : null);
    });
    return { asked, load };
  };

  it("has both directions and the gusts on a coarser grid, and hands on their memory", async () => {
    const { asked, load } = setup("known");
    const map = await load({ kind: "wind", ...when, hasDetails: true }, signal);
    expect(asked).toEqual([["windEast", "windNorth"], ["gust"]]);
    if (map?.kind !== "wind") throw new Error("no wind");
    const { east, north } = map.flow;
    expect([east, north, map.gust].map((field) => [field!.width, field!.height, field!.values[0]])).toEqual([
      [2, 3, 3],
      [2, 3, 4],
      [2, 3, 9],
    ]);
    expect(map.runMs).toBe(7);
    expect(buffersOf(map)).toEqual([east, north, map.gust!].map(({ values }) => values.buffer));
  });

  it.each(["unknown", "broken"] as const)("does without the gusts when they are %s", async (gust) => {
    const map = await setup(gust).load({ kind: "wind", ...when, hasDetails: true }, signal);
    expect(map).toMatchObject({ kind: "wind", gust: null });
    expect(buffersOf(map!)).toHaveLength(2);
  });

  it("asks for no gusts that are not wanted", async () => {
    const { asked, load } = setup("known");
    await load({ kind: "jetStream", ...when }, signal);
    expect(asked).toEqual([["jetEast", "jetNorth"]]);
  });
});

describe("a map of the sea", () => {
  const { signal } = new AbortController();
  const when = { atMs: 0, wallMs: 0 };
  const grid = (value: number, step: number) => ({
    width: 4,
    height: 5,
    step,
    values: Int16Array.from({ length: 20 }, (_, i) => (i < 4 ? GAP : value)),
  });
  const setup = (period: "known" | "broken") => {
    const asked: WeatherFieldName[][] = [];
    const load = createWeatherMapLoader(undefined, ({ names }) => {
      asked.push([...names]);
      if (names[0] === "currentEast") return Promise.resolve({ fields: [grid(5, 1), grid(6, 1)], runMs: 7 });
      if (names[0] !== "wavePeriod") return Promise.resolve({ fields: [grid(300, 0.01), grid(900, 0.1)], runMs: 7 });
      return period === "known"
        ? Promise.resolve({ fields: [grid(800, 0.01)], runMs: 7 })
        : Promise.reject(new Error("no answer"));
    });
    return { asked, load };
  };

  it("has a picture of how high waves are, where they run to, and the numbers for a click", async () => {
    const { asked, load } = setup("known");
    const map = await load({ kind: "waves", ...when, hasDetails: true }, signal);
    expect(asked).toEqual([["waveHeight", "waveDirection"], ["wavePeriod"]]);
    if (map?.kind !== "waves" || !map.waves) throw new Error("no waves");
    const { height, period, png } = map.waves;
    expect([height, period].map((field) => [...field!.values])).toEqual([
      [GAP, GAP, 300, 300, 300, 300],
      [GAP, GAP, 800, 800, 800, 800],
    ]);
    // From the east, so to the west, and nowhere on land.
    expect([...map.flow.east.values]).toEqual([0, 0, -300, -300, -300, -300]);
    expect([...map.flow.north.values].every((value) => Math.abs(value) === 0)).toBe(true);
    expect([...png.subarray(1, 4)]).toEqual([80, 78, 71]);
    const buffers = buffersOf(map);
    expect(new Set(buffers)).toEqual(
      new Set([map.flow.east, map.flow.north, height, period!].map(({ values }) => values.buffer).concat(png.buffer)),
    );
    expect(buffers).toHaveLength(5);
  });

  it("is shown without the time between waves when that is broken", async () => {
    const map = await setup("broken").load({ kind: "waves", ...when, hasDetails: true }, signal);
    expect(map).toMatchObject({ kind: "waves", waves: { period: null } });
  });

  it("keeps every number of the currents, and asks for nothing more", async () => {
    const { asked, load } = setup("known");
    const map = await load({ kind: "seaCurrents", ...when, hasDetails: true }, signal);
    expect(asked).toEqual([["currentEast", "currentNorth"]]);
    expect(map).toMatchObject({ kind: "seaCurrents", gust: null, flow: { east: { width: 4, height: 5 } } });
    expect(buffersOf(map!)).toHaveLength(2);
  });
});
