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
import { parseCsv } from "./csv";
import { type Airport, countRoutes, rankAirports, routesOf } from "./flightRoutesLib";

describe("parseCsv", () => {
  it("reads quotes, commas, and line ends within fields", () => {
    expect(parseCsv('id,"name"\r\n1,"A ""b"", c"\n2,"x\ny"\n3,\n')).toEqual([
      { id: "1", name: 'A "b", c' },
      { id: "2", name: "x\ny" },
      { id: "3", name: "" },
    ]);
  });
});

describe("routes between airports", () => {
  it("are the same both ways, and none leads back to where it began", () => {
    expect(routesOf(["B-A", "A-B", "A-A", "A-C"])).toEqual([["A", "B"], ["A", "C"]]);
  });

  it("are counted for the airports at both ends", () => {
    expect([...countRoutes([["A", "B"], ["A", "C"]])]).toEqual([["A", 2], ["B", 1], ["C", 1]]);
  });
});

describe("rankAirports", () => {
  const at = (code: string, lonDeg: number): Airport => ({ code, lonDeg, latDeg: 0 });
  const counts = new Map([["hub", 100], ["second", 90], ["next", 80], ["far", 40]]);
  const rank = (count: number) =>
    rankAirports(
      [at("far", 90), at("next", 3), at("second", 0.5), at("hub", 0)],
      counts,
      count,
    ).map(({ code }) => code);

  it("puts a distant airport before a bigger one next to a hub", () => {
    expect(rank(2)).toEqual(["hub", "far"]);
  });

  it("leaves out the second airport of a city, and stops when there are no more", () => {
    expect(rank(9)).toEqual(["hub", "far", "next"]);
  });
});
