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
import { AIRLINES } from "./airlines";
import { parseFlightQuery } from "./flightNumber";

describe("parseFlightQuery", () => {
  it.each([
    ["LH 401", "LH 401", ["DLH401", "CLH401"]],
    ["lh0401", "LH 401", ["DLH401", "CLH401"]],
    [" ek-1 ", "EK 1", ["UAE1"]],
    ["B61234", "B6 1234", ["JBU1234"]],
    ["6E 21", "6E 21", ["IGO21"]],
    ["U2 8001", "U2 8001", ["EZY8001", "EJU8001", "EZS8001"]],
    ["DLH401", "LH 401", ["DLH401"]],
    ["BAW4KT", "BAW4KT", ["BAW4KT"]],
    ["N123AB", "N123AB", ["N123AB"]],
    ["N12345", "N12345", ["N12345"]],
    ["ZZ 99", "ZZ99", ["ZZ99"]],
  ])("reads %s", (typed, label, callSigns) => {
    expect(parseFlightQuery(typed)).toMatchObject({ label, callSigns });
  });

  it.each(["", "LH", "a very long name", "§§§§"])("refuses %s", (typed) => {
    expect(parseFlightQuery(typed)).toBeNull();
  });

  it("names the airline from either code", () => {
    expect(parseFlightQuery("LH401")!.airlineName).toBe("Lufthansa");
    expect(parseFlightQuery("BAW4KT")!.airlineName).toBe("British Airways");
    expect(parseFlightQuery("XXX12")!.airlineName).toBeNull();
  });
});

describe("AIRLINES", () => {
  it("has well-formed codes, each once", () => {
    const iata = AIRLINES.map((airline) => airline.iata);
    const icao = AIRLINES.flatMap((airline) => airline.icao);
    expect(new Set(iata).size).toBe(iata.length);
    expect(new Set(icao).size).toBe(icao.length);
    expect(iata.filter((code) => !/^[A-Z0-9]{2}$/.test(code))).toEqual([]);
    expect(icao.filter((code) => !/^[A-Z]{3}$/.test(code))).toEqual([]);
    expect(AIRLINES.filter(({ name }) => name === "")).toEqual([]);
  });
});
