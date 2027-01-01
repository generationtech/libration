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
import { decodeStormRecord } from "../../src/core/stormRecord";
import { encodeStormRecord, recordName, stormRowReader, type StormRow } from "./stormRecordLib";

const HOUR = 3_600_000;
const START = Date.UTC(2001, 8, 1);
const row = (hours: number, patch: Partial<StormRow> = {}): StormRow => ({
  id: "A",
  name: "ERIN",
  timeMs: START + hours * HOUR,
  lat: 20,
  lon: 179 + hours / 6,
  wind: 50,
  status: "TS",
  ...patch,
});
const storms = (rows: StormRow[]) => decodeStormRecord(encodeStormRecord(rows)).stormsBetween(0, 4e12);

describe("the cut of the record of storms", () => {
  it("reads only the columns of U.S. agencies", () => {
    const read = stormRowReader("SID,NAME,ISO_TIME,LAT,LON,USA_LAT,USA_LON,USA_WIND,USA_STATUS");
    expect(read("A,ERIN,2001-09-01 06:00:00,1,2,20.5,-50.1,35,TS")).toEqual({
      id: "A", name: "ERIN", timeMs: START + 6 * HOUR, lat: 20.5, lon: -50.1, wind: 35, status: "TS",
    });
    expect(read("A,ERIN,2001-09-01 06:00:00,1,2, , , , ")).toBeNull();
    // The line below the header has units.
    expect(read(" , , ,degrees_north,degrees_east,degrees_north,degrees_east,kts, ")).toBeNull();
    expect(() => stormRowReader("SID,NAME")).toThrow(/no column ISO_TIME/);
  });

  it("keeps places every six hours, on across 180 degrees", () => {
    const [storm] = storms([row(0), row(3), row(6), row(12, { lon: -179 })]);
    expect(storm!.name).toBe("Erin");
    expect(storm!.track.map(({ lonDeg }) => lonDeg)).toEqual([179, 180, 181]);
    expect(storm!.track.map(({ timeMs }) => (timeMs - START) / HOUR)).toEqual([0, 6, 12]);
  });

  it("drops what came before and after the tropical storm, but not a weak spell in between", () => {
    const states = ["DB", "TD", "TS", "LO", "TS", "EX"];
    const [storm] = storms(states.map((status, i) => row(i * 6, { status })));
    expect(storm!.track.map(({ timeMs }) => (timeMs - START) / HOUR)).toEqual([6, 12, 18, 24]);
  });

  it("fills a gap", () => {
    const [storm] = storms([row(0, { wind: 40 }), row(18, { wind: 70 })]);
    expect(storm!.track.map(({ windKt }) => windKt)).toEqual([40, 50, 60, 70]);
  });

  it("leaves out storms that stayed weak or began after the record", () => {
    const late = row(0, { id: "C", timeMs: Date.UTC(2026, 0, 2) });
    expect(storms([row(0, { wind: 30 }), row(0, { id: "B", name: "FELIX" }), late]).map(({ name }) => name)).toEqual(["Felix"]);
  });

  it("writes names as they are spoken", () => {
    expect(["JOAN:MIRIAM", "CHOI-WAN", "UNNAMED"].map(recordName)).toEqual(["Joan-Miriam", "Choi-Wan", "Unnamed"]);
  });
});
