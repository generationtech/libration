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
import { nearestWithin } from "./greatCircle";
import {
  describeEruption,
  eruptionsAt,
  type VolcanicEruption,
} from "./volcanicEruptions";

const day = (text: string): number => Date.parse(text);
const eruption = (
  volcanoId: string,
  start: string,
  end: string | null,
  place = { lonDeg: 15, latDeg: 37.7 },
): VolcanicEruption => ({
  volcanoId,
  name: volcanoId,
  startMs: day(start),
  endMs: end === null ? null : day(end),
  ...place,
});

describe("eruptions that go on at a time", () => {
  const list = [
    eruption("Etna", "2021-02-16", "2021-04-02"),
    eruption("Fuego", "2002-01-04", null),
    eruption("La Palma", "2021-09-19", "2021-12-15"),
  ];
  const namesAt = (time: string) => eruptionsAt(list, day(time)).map(({ name }) => name);

  it("leaves out those not begun and those over", () => {
    expect(namesAt("2001-01-01")).toEqual([]);
    expect(namesAt("2021-03-01")).toEqual(["Etna", "Fuego"]);
    expect(namesAt("2021-09-19")).toEqual(["La Palma", "Fuego"]);
    expect(namesAt("2021-12-15")).toEqual(["Fuego"]);
  });

  it("takes the first of two that overlap at one volcano", () => {
    const both = [eruption("Etna", "2021-03-01", null), eruption("Etna", "2021-02-01", null)];
    expect(eruptionsAt(both, day("2021-04-01"))).toEqual([both[1]]);
  });
});

describe("the eruption at a place", () => {
  const etna = eruption("Etna", "2021-02-16", null);
  const stromboli = eruption("Stromboli", "2021-02-16", null, { lonDeg: 15.2, latDeg: 38.8 });

  it("is the nearest within reach", () => {
    expect(nearestWithin([etna, stromboli], { lonDeg: 15.1, latDeg: 38.5 }, 3)).toBe(stromboli);
    expect(nearestWithin([etna, stromboli], { lonDeg: 20, latDeg: 38 }, 1)).toBeNull();
  });

  it("is found across the date line", () => {
    const tonga = eruption("Tonga", "2021-12-21", null, { lonDeg: 179.9, latDeg: -20 });
    expect(nearestWithin([tonga], { lonDeg: -179.9, latDeg: -20 }, 1)).toBe(tonga);
  });

  it("is described by when it was listed", () => {
    expect(describeEruption(etna)).toBe("Etna, listed as erupting since 16 Feb 2021");
  });
});
