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
import { decodeStormRecord, STORM_RECORD_FROM_MS, STORM_RECORD_UNTIL_MS } from "./stormRecord";

const bytes = new Uint8Array(gunzipSync(readFileSync("src/assets/earth/tropical-storms.bin")));
const record = decodeStormRecord(bytes);
const during = (from: string, to = from) => record.stormsBetween(Date.parse(from), Date.parse(to));
const find = (day: string, name: string) => {
  const storm = during(day).find((other) => other.name === name);
  if (!storm) throw new Error(`No ${name} on ${day}`);
  return storm;
};
const strongest = (day: string, name: string) =>
  find(day, name).track.reduce((a, b) => (b.windKt > a.windKt ? b : a));

describe("the record of past storms", () => {
  it("has Katrina at its strongest in the Gulf of Mexico", () => {
    const peak = strongest("2005-08-28T12:00Z", "Katrina");
    expect(peak.windKt).toBe(150);
    expect(new Date(peak.timeMs).toISOString()).toBe("2005-08-28T18:00:00.000Z");
    expect(peak.latDeg).toBeCloseTo(26.3, 1);
    expect(peak.lonDeg).toBeCloseTo(-88.6, 1);
  });

  it("has the strongest storms of other oceans", () => {
    expect(strongest("2013-11-07T12:00Z", "Haiyan").windKt).toBe(170);
    expect(strongest("2015-10-23T12:00Z", "Patricia").windKt).toBe(185);
  });

  it("has a likely number of storms in every year", () => {
    const first = new Date(STORM_RECORD_FROM_MS).getUTCFullYear();
    const last = new Date(STORM_RECORD_UNTIL_MS).getUTCFullYear() - 1;
    const counts = Array.from({ length: last - first + 1 }, (_, i) =>
      during(`${first + i}-01-01T00:00Z`, `${first + i}-12-31T18:00Z`).length,
    );
    expect(counts).toHaveLength(46);
    // 2010 is the quietest year known.
    expect(counts.indexOf(Math.min(...counts))).toBe(2010 - first);
    expect(Math.min(...counts)).toBeGreaterThan(60);
    expect(Math.max(...counts)).toBeLessThan(115);
  });

  it("crosses 180 degrees without a jump", () => {
    const { track } = find("2006-09-01T00:00Z", "Ioke");
    const steps = track.slice(1).map(({ lonDeg }, i) => Math.abs(lonDeg - track[i]!.lonDeg));
    expect(Math.max(...steps)).toBeLessThan(13);
    expect(Math.max(...track.map(({ lonDeg }) => Math.abs(lonDeg)))).toBeGreaterThan(180);
  });

  it("refuses a file that was cut off", () => {
    expect(() => decodeStormRecord(bytes.slice(0, -1))).toThrow(/not whole/);
  });
});
