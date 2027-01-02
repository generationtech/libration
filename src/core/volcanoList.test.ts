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

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  decodeVolcanoList,
  describeEruptingVolcano,
  describeVolcano,
  LAST_ERUPTIONS,
  restingVolcanoes,
  type Volcano,
} from "./volcanoList";

const volcanoes = decodeVolcanoList(gunzipSync(readFileSync("src/assets/earth/volcanoes.bin")));
const named = (name: string): Volcano => volcanoes.find((volcano) => volcano.name === name)!;
const eruptionOf = (volcanoId: string) => ({
  volcanoId,
  name: "Etna",
  lonDeg: 15,
  latDeg: 37.7,
  startMs: Date.UTC(2026, 9, 25),
  endMs: null,
});

describe("the bundled list of volcanoes", () => {
  it("has them all over the world, each number once, with known last eruptions", () => {
    expect(volcanoes.length).toBe(1610);
    const ids = volcanoes.flatMap(({ id }) => id ?? []);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { lonDeg, latDeg, name, lastEruption } of volcanoes) {
      expect(Math.abs(lonDeg)).toBeLessThanOrEqual(180);
      expect(Math.abs(latDeg)).toBeLessThanOrEqual(90);
      expect(name).not.toMatch(/,|\[|^Unnamed$/);
      expect(lastEruption === null || lastEruption in LAST_ERUPTIONS).toBe(true);
    }
  });

  it("knows Etna, Fujisan, and Ruiz", () => {
    expect(named("Etna")).toMatchObject({ id: "211060", form: "Stratovolcano", lastEruption: "D1" });
    expect(named("Fujisan")).toMatchObject({ lastEruption: "D4" });
    expect(named("Nevado del Ruiz")).toMatchObject({ lastEruption: "D1" });
  });
});

describe("resting volcanoes", () => {
  it("are those that do not erupt", () => {
    const resting = restingVolcanoes(volcanoes, [eruptionOf("211060")]);
    expect(resting.length).toBe(volcanoes.length - 1);
    expect(resting).not.toContain(named("Etna"));
  });

  it("keep those without a number", () => {
    const some = [{ ...named("Etna"), id: null }];
    expect(restingVolcanoes(some, [eruptionOf("211060")])).toEqual(some);
  });
});

describe("the card of a volcano", () => {
  const fuji: Volcano = {
    id: "283030",
    name: "Fuji",
    lonDeg: 138.7,
    latDeg: 35.4,
    heightM: 3776,
    form: "Stratovolcano",
    lastEruption: "D4",
  };
  const detailsOf = (change: Partial<Volcano>) => describeVolcano({ ...fuji, ...change }).details;

  it("says its form, height, and last eruption", () => {
    expect(describeVolcano(fuji)).toEqual({
      name: "Fuji",
      details: ["Stratovolcano, 3,776 m high", "Last known eruption: 1700 to 1799"],
      links: [],
    });
  });

  it("leaves out what is not known", () => {
    expect(detailsOf({ heightM: -1200 })[0]).toBe("Stratovolcano, top 1,200 m under the sea");
    expect(detailsOf({ heightM: null })[0]).toBe("Stratovolcano");
    expect(detailsOf({ form: null })[0]).toBe("Volcano, 3,776 m high");
    expect(detailsOf({ form: null, heightM: null, lastEruption: null })).toEqual([
      "When it last erupted is not known",
    ]);
  });

  it("says of one that erupts since when, with its form and height once they are known", () => {
    const eruption = eruptionOf("283030");
    const name = "Etna, listed as erupting since 25 Oct 2026";
    expect(describeEruptingVolcano(eruption, [])).toEqual({ name, details: [], links: [] });
    expect(describeEruptingVolcano(eruption, [fuji])).toEqual({
      name,
      details: ["Stratovolcano, 3,776 m high"],
      links: [],
    });
  });
});
