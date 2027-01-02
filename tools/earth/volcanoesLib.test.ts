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
import { type NoaaVolcano, plainName, volcanoRow } from "./volcanoesLib";

const etna: NoaaVolcano = {
  newNum: 211060,
  name: "Etna",
  latitude: 37.7344,
  longitude: 15.0041,
  elevation: 3350,
  morphology: "Shield volcanoes",
  timeErupt: "D2",
};
const rowOf = (change: Partial<NoaaVolcano>, erupted: string[] = []) =>
  volcanoRow({ ...etna, ...change }, new Set(erupted));

describe("names in NOAA's list of volcanoes", () => {
  it.each([
    ["Ruiz, Nevado del", "Nevado del Ruiz"],
    ["Est, Ile de l'", "Ile de l'Est"],
    ["Marha, Jabal el-", "Jabal el-Marha"],
    ["Zaozan [Zaosan]", "Zaozan (Zaosan)"],
    ["Northern EPR at 9.8°N", "Northern East Pacific Rise at 9.8°N"],
    ["Unnamed", "Unnamed volcano"],
    ["St. Helens", "St. Helens"],
  ])("turns %s into %s", (listed, plain) => {
    expect(plainName(listed)).toBe(plain);
  });
});

describe("a row of the bundled list", () => {
  it("keeps what the map needs", () => {
    expect(rowOf({})).toEqual(["211060", "Etna", 15.004, 37.734, 3350, "Shield volcano", "D2"]);
  });

  it("brings the last eruption up to date", () => {
    expect(rowOf({}, ["211060"])?.[6]).toBe("D1");
    expect(rowOf({ newNum: null }, ["211060"])?.[6]).toBe("D2");
  });

  it("knows no eruption for the codes that do not date one", () => {
    expect(["U", "U1", "Unknown", "?", "Q", null].map((timeErupt) => rowOf({ timeErupt })?.[6])).toEqual(
      ["U", "U", null, null, null, null],
    );
  });

  it("leaves out what is no volcano", () => {
    expect(rowOf({ morphology: "Mud volcano" })).toBeNull();
    expect(rowOf({ morphology: "Unknown", elevation: null })).toEqual([
      "211060", "Etna", 15.004, 37.734, null, null, "D2",
    ]);
  });
});
